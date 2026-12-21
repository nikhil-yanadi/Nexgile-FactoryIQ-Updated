import bcrypt from 'bcryptjs';
import {Router} from 'express';
import {
  ALL_MODULE_PERMISSIONS,
  db,
  parsePermissions,
  toSafeUser,
  type UserRecord,
} from '../db';
import {
  requireAdmin,
  requireAuth,
  verifySameOrigin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import {logActivity} from '../schemaPhase2';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = new Set(['Administrator', 'User']);
const ALLOWED_SITES = new Set(['DE-01', 'US-02', 'MY-03', 'MX-04']);
const ALLOWED_RESET_STATUSES = new Set([
  'logged_pending_admin',
  'resolved',
  'dismissed',
]);

router.use(requireAuth, requireAdmin);

function actorName(req: AuthenticatedRequest): string {
  return req.user?.name || req.user?.email || 'Administrator';
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val.trim() : fallback;
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function countActiveAdmins(excludeId?: number): number {
  if (excludeId) {
    return (
      db
        .prepare(
          `SELECT COUNT(*) as count FROM users WHERE role = 'Administrator' AND is_active = 1 AND id != ?`
        )
        .get(excludeId) as {count: number}
    ).count;
  }
  return (
    db
      .prepare(
        `SELECT COUNT(*) as count FROM users WHERE role = 'Administrator' AND is_active = 1`
      )
      .get() as {count: number}
  ).count;
}

router.get('/overview', (_req, res) => {
  const users = db
    .prepare('SELECT * FROM users ORDER BY id DESC')
    .all() as UserRecord[];
  const safeUsers = users.map(toSafeUser);

  const resetRequests = db
    .prepare('SELECT * FROM password_reset_requests ORDER BY id DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  const inquiries = db
    .prepare('SELECT * FROM contact_inquiries ORDER BY id DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  const activities = db
    .prepare('SELECT * FROM activities ORDER BY id DESC LIMIT 50')
    .all() as Array<Record<string, unknown>>;

  const activeUsers = safeUsers.filter(u => u.isActive).length;
  const inactiveUsers = safeUsers.length - activeUsers;
  const adminCount = safeUsers.filter(u => u.role === 'Administrator').length;
  const standardUserCount = safeUsers.length - adminCount;
  const openResetRequests = resetRequests.filter(
    r => r.status === 'logged_pending_admin'
  ).length;

  const siteCounts = new Map<string, number>();
  for (const u of safeUsers) {
    siteCounts.set(u.siteCode, (siteCounts.get(u.siteCode) || 0) + 1);
  }
  const usersBySite = Array.from(siteCounts.entries()).map(([site, count]) => ({
    site,
    count,
  }));

  const moduleCounts = new Map<string, number>();
  for (const a of activities) {
    const mod = String(a.module || 'System');
    moduleCounts.set(mod, (moduleCounts.get(mod) || 0) + 1);
  }
  const activityByModule = Array.from(moduleCounts.entries()).map(
    ([module, count]) => ({module, count})
  );

  res.json({
    kpis: {
      totalUsers: safeUsers.length,
      activeUsers,
      inactiveUsers,
      adminCount,
      standardUserCount,
      openResetRequests,
      totalInquiries: inquiries.length,
      recentActivityCount: activities.length,
    },
    roleBreakdown: [
      {name: 'Administrators', value: adminCount, color: '#2563EB'},
      {name: 'Standard Users', value: standardUserCount, color: '#0F172A'},
    ].filter(item => item.value > 0),
    usersBySite,
    activityByModule,
    recentActivities: activities.slice(0, 12),
    resetRequests,
    inquiries,
    availablePermissions: [...ALL_MODULE_PERMISSIONS],
  });
});

router.get('/users', (req, res) => {
  const search = asString(req.query.search).toLowerCase();
  const roleFilter = asString(req.query.role);
  const statusFilter = asString(req.query.status);

  const rawUsers = db
    .prepare('SELECT * FROM users ORDER BY id DESC')
    .all() as UserRecord[];
  let users = rawUsers.map(toSafeUser);

  if (search) {
    users = users.filter(
      u =>
        u.name.toLowerCase().includes(search) ||
        u.email.toLowerCase().includes(search) ||
        u.department.toLowerCase().includes(search) ||
        u.siteCode.toLowerCase().includes(search)
    );
  }
  if (roleFilter && roleFilter !== 'All') {
    users = users.filter(u => u.role === roleFilter);
  }
  if (statusFilter === 'active') {
    users = users.filter(u => u.isActive);
  } else if (statusFilter === 'inactive') {
    users = users.filter(u => !u.isActive);
  }

  res.json({users});
});

router.post('/users', verifySameOrigin, async (req: AuthenticatedRequest, res) => {
  const name = asString(req.body?.name);
  const email = asString(req.body?.email).toLowerCase();
  const password =
    typeof req.body?.password === 'string' ? req.body.password : '';
  const role = ALLOWED_ROLES.has(asString(req.body?.role))
    ? asString(req.body?.role)
    : 'User';
  const department = asString(req.body?.department) || 'Operations';
  const siteCode = ALLOWED_SITES.has(asString(req.body?.siteCode))
    ? asString(req.body?.siteCode)
    : 'DE-01';
  const isActive =
    typeof req.body?.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : 1;
  const permissions = parsePermissions(req.body?.permissions, role).filter(
    p => p !== 'admin'
  );

  if (name.length < 2 || name.length > 120) {
    res.status(400).json({error: 'Full name must be at least 2 characters.'});
    return;
  }
  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    res.status(400).json({error: 'Please provide a valid work email address.'});
    return;
  }
  if (password.length < 8) {
    res.status(400).json({error: 'Initial password must be at least 8 characters.'});
    return;
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(email) as {id: number} | undefined;
  if (existing) {
    res.status(409).json({error: 'An account with this email already exists.'});
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const info = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, department, site_code, is_active, permissions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name,
      email,
      passwordHash,
      role,
      department,
      siteCode,
      isActive,
      JSON.stringify(permissions)
    );

  const created = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(info.lastInsertRowid) as UserRecord;
  logActivity(
    'Admin',
    `Created ${role} account for ${name} (${email}).`,
    actorName(req)
  );
  res.status(201).json({user: toSafeUser(created)});
});

router.put('/users/:id', verifySameOrigin, async (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({error: 'Invalid user ID.'});
    return;
  }

  const existing = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(id) as UserRecord | undefined;
  if (!existing) {
    res.status(404).json({error: 'User account not found.'});
    return;
  }

  const name = asString(req.body?.name, existing.name);
  const role = ALLOWED_ROLES.has(asString(req.body?.role))
    ? asString(req.body?.role)
    : existing.role;
  const department = asString(req.body?.department, existing.department);
  const siteCode = ALLOWED_SITES.has(asString(req.body?.siteCode))
    ? asString(req.body?.siteCode)
    : existing.site_code;
  const isActive =
    typeof req.body?.isActive === 'boolean'
      ? req.body.isActive
        ? 1
        : 0
      : existing.is_active;
  const permissions =
    req.body?.permissions !== undefined
      ? parsePermissions(req.body.permissions, role).filter(p => p !== 'admin')
      : parsePermissions(existing.permissions, role).filter(p => p !== 'admin');
  const newPassword =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || name.length > 120) {
    res.status(400).json({error: 'Full name must be at least 2 characters.'});
    return;
  }

  if (req.user?.id === id && isActive === 0) {
    res.status(400).json({error: 'You cannot deactivate your own account.'});
    return;
  }

  if (
    existing.role === 'Administrator' &&
    (role !== 'Administrator' || isActive === 0) &&
    countActiveAdmins(id) === 0
  ) {
    res.status(400).json({
      error: 'At least one active Administrator account must remain enabled.',
    });
    return;
  }

  if (newPassword && newPassword.length < 8) {
    res.status(400).json({error: 'New password must be at least 8 characters.'});
    return;
  }

  if (newPassword) {
    const hash = await bcrypt.hash(newPassword, 12);
    db.prepare(
      `UPDATE users SET name=?, role=?, department=?, site_code=?, is_active=?, permissions=?, password_hash=? WHERE id=?`
    ).run(
      name,
      role,
      department || 'Operations',
      siteCode,
      isActive,
      JSON.stringify(permissions),
      hash,
      id
    );
  } else {
    db.prepare(
      `UPDATE users SET name=?, role=?, department=?, site_code=?, is_active=?, permissions=? WHERE id=?`
    ).run(
      name,
      role,
      department || 'Operations',
      siteCode,
      isActive,
      JSON.stringify(permissions),
      id
    );
  }

  const updated = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(id) as UserRecord;
  logActivity(
    'Admin',
    `Updated user ${updated.email} (role: ${updated.role}, active: ${isActive === 1 ? 'Yes' : 'No'}).`,
    actorName(req)
  );
  res.json({user: toSafeUser(updated)});
});

router.patch(
  '/users/:id/status',
  verifySameOrigin,
  (req: AuthenticatedRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({error: 'Invalid user ID.'});
      return;
    }

    const existing = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRecord | undefined;
    if (!existing) {
      res.status(404).json({error: 'User account not found.'});
      return;
    }

    const isActive = req.body?.isActive ? 1 : 0;
    if (req.user?.id === id && isActive === 0) {
      res.status(400).json({error: 'You cannot deactivate your own account.'});
      return;
    }
    if (
      existing.role === 'Administrator' &&
      isActive === 0 &&
      countActiveAdmins(id) === 0
    ) {
      res.status(400).json({
        error: 'At least one active Administrator account must remain enabled.',
      });
      return;
    }

    db.prepare('UPDATE users SET is_active=? WHERE id=?').run(isActive, id);
    const updated = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRecord;
    logActivity(
      'Admin',
      `${isActive === 1 ? 'Activated' : 'Deactivated'} user account ${updated.email}.`,
      actorName(req)
    );
    res.json({user: toSafeUser(updated)});
  }
);

router.get('/activity', (req, res) => {
  const moduleFilter = asString(req.query.module);
  const search = asString(req.query.search).toLowerCase();
  const limitRaw = Number(req.query.limit);
  const limit = Number.isInteger(limitRaw) && limitRaw > 0 && limitRaw <= 200 ? limitRaw : 100;

  let activities = db
    .prepare('SELECT * FROM activities ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;

  if (moduleFilter && moduleFilter !== 'All') {
    activities = activities.filter(a => a.module === moduleFilter);
  }
  if (search) {
    activities = activities.filter(
      a =>
        String(a.summary).toLowerCase().includes(search) ||
        String(a.actor).toLowerCase().includes(search) ||
        String(a.module).toLowerCase().includes(search)
    );
  }

  res.json({activities});
});

router.get('/reset-requests', (_req, res) => {
  const resetRequests = db
    .prepare('SELECT * FROM password_reset_requests ORDER BY id DESC LIMIT 100')
    .all();
  res.json({resetRequests});
});

router.patch(
  '/reset-requests/:id',
  verifySameOrigin,
  (req: AuthenticatedRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({error: 'Invalid reset request ID.'});
      return;
    }
    const existing = db
      .prepare('SELECT * FROM password_reset_requests WHERE id = ?')
      .get(id) as {id: number; email: string; status: string} | undefined;
    if (!existing) {
      res.status(404).json({error: 'Password reset request not found.'});
      return;
    }
    const status = asString(req.body?.status);
    if (!ALLOWED_RESET_STATUSES.has(status)) {
      res.status(400).json({error: 'Invalid status.'});
      return;
    }
    db.prepare('UPDATE password_reset_requests SET status=? WHERE id=?').run(
      status,
      id
    );
    logActivity(
      'Admin',
      `Marked password reset request for ${existing.email} as ${status}.`,
      actorName(req)
    );
    res.json({
      resetRequest: db
        .prepare('SELECT * FROM password_reset_requests WHERE id = ?')
        .get(id),
    });
  }
);

router.get('/inquiries', (_req, res) => {
  const inquiries = db
    .prepare('SELECT * FROM contact_inquiries ORDER BY id DESC LIMIT 100')
    .all();
  res.json({inquiries});
});

router.delete(
  '/inquiries/:id',
  verifySameOrigin,
  (req: AuthenticatedRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({error: 'Invalid inquiry ID.'});
      return;
    }
    const existing = db
      .prepare('SELECT reference_code, email FROM contact_inquiries WHERE id = ?')
      .get(id) as {reference_code: string; email: string} | undefined;
    if (!existing) {
      res.status(404).json({error: 'Inquiry not found.'});
      return;
    }
    db.prepare('DELETE FROM contact_inquiries WHERE id = ?').run(id);
    logActivity(
      'Admin',
      `Archived contact inquiry ${existing.reference_code} (${existing.email}).`,
      actorName(req)
    );
    res.json({ok: true});
  }
);

export default router;
