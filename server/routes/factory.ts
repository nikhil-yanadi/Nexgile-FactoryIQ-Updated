import bcrypt from 'bcryptjs';
import {Router} from 'express';
import {db, toSafeUser, type UserRecord} from '../db';
import {
  requireAdmin,
  requireAuth,
  requirePermission,
  verifySameOrigin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import {logActivity} from '../schemaPhase2';

const router = Router();

router.use(requireAuth);

// Role-based module access checks (Administrators bypass automatically)
router.use('/projects', requirePermission('projects'));
router.use('/milestones', requirePermission('projects'));
router.use('/ecos', requirePermission('projects'));
router.use('/production', requirePermission('projects'));
router.use('/quality', requirePermission('quality'));
router.use('/supply', requirePermission('supply-chain'));
router.use('/service', requirePermission('service'));
router.use('/documents', requirePermission('documents'));
router.use('/analytics', requirePermission('analytics'));

function actorName(req: AuthenticatedRequest): string {
  return req.user?.name || req.user?.email || 'Operator';
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val.trim() : fallback;
}

function asNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// =========================================================
// PERSONALIZED USER OVERVIEW
// =========================================================
router.get('/user/overview', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const perms = new Set(user.permissions);

  const projects = db.prepare('SELECT id, code, name, status, progress, target_date, manager FROM projects ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const workOrders = db.prepare('SELECT id, status, planned_qty, completed_qty FROM work_orders').all() as Array<Record<string, unknown>>;
  const ncrs = db.prepare('SELECT id, ncr_number, title, severity, status, site_code FROM ncrs').all() as Array<Record<string, unknown>>;
  const pos = db.prepare('SELECT id, status, total_usd FROM purchase_orders').all() as Array<Record<string, unknown>>;
  const inventory = db.prepare('SELECT id, on_hand, safety_stock, unit_cost, lifecycle_status FROM inventory_items').all() as Array<Record<string, unknown>>;
  const rmas = db.prepare('SELECT id, stage FROM rma_cases').all() as Array<Record<string, unknown>>;
  const docs = db.prepare('SELECT id, status FROM documents').all() as Array<Record<string, unknown>>;
  const activities = db.prepare('SELECT * FROM activities ORDER BY id DESC LIMIT 10').all();

  const isAdmin = user.role === 'Administrator';
  const has = (key: string) => isAdmin || perms.has(key);

  res.json({
    user,
    stats: {
      activeProjects: has('projects') ? projects.filter(p => p.status === 'Active' || p.status === 'At Risk').length : null,
      totalProjects: has('projects') ? projects.length : null,
      activeWorkOrders: has('projects') ? workOrders.filter(w => w.status === 'In Progress').length : null,
      openNcrs: has('quality') ? ncrs.filter(n => n.status !== 'Closed').length : null,
      activePos: has('supply-chain') ? pos.filter(p => p.status !== 'Received').length : null,
      lowStockItems: has('supply-chain') ? inventory.filter(i => Number(i.on_hand) < Number(i.safety_stock)).length : null,
      inventoryValue: has('supply-chain') ? Math.round(inventory.reduce((a, i) => a + Number(i.on_hand) * Number(i.unit_cost), 0)) : null,
      openRmas: has('service') ? rmas.filter(r => r.stage !== 'Resolved').length : null,
      totalDocuments: has('documents') ? docs.length : null,
      totalModules: isAdmin ? 8 : user.permissions.length,
    },
    featuredProjects: has('projects') ? projects.slice(0, 4) : [],
    activities,
  });
});

// =========================================================
// DASHBOARD SUMMARY
// =========================================================
router.get('/dashboard/summary', (_req, res) => {
  const projects = db.prepare('SELECT * FROM projects ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const workOrders = db.prepare('SELECT * FROM work_orders').all() as Array<Record<string, unknown>>;
  const ncrs = db.prepare('SELECT * FROM ncrs').all() as Array<Record<string, unknown>>;
  const capas = db.prepare('SELECT * FROM capas').all() as Array<Record<string, unknown>>;
  const inventory = db.prepare('SELECT * FROM inventory_items').all() as Array<Record<string, unknown>>;
  const suppliers = db.prepare('SELECT * FROM suppliers').all() as Array<Record<string, unknown>>;
  const shipments = db.prepare('SELECT * FROM shipments').all() as Array<Record<string, unknown>>;
  const rmas = db.prepare('SELECT * FROM rma_cases').all() as Array<Record<string, unknown>>;
  const activities = db.prepare('SELECT * FROM activities ORDER BY id DESC LIMIT 10').all();
  const milestones = db
    .prepare(
      `SELECT m.*, p.code as project_code, p.name as project_name
       FROM project_milestones m
       JOIN projects p ON p.id = m.project_id
       ORDER BY m.due_date ASC LIMIT 6`
    )
    .all();

  const totalProjects = projects.length;
  const activeProjects = projects.filter(p => p.status === 'Active' || p.status === 'At Risk').length;
  const completedProjects = projects.filter(p => p.status === 'Completed').length;
  const delayedProjects = projects.filter(p => p.status === 'Delayed').length;
  const avgProgress =
    totalProjects > 0
      ? Math.round(projects.reduce((acc, p) => acc + Number(p.progress || 0), 0) / totalProjects)
      : 0;

  const avgYield =
    workOrders.length > 0
      ? Number((workOrders.reduce((a, w) => a + Number(w.yield_rate || 0), 0) / workOrders.length).toFixed(1))
      : 0;
  const totalPlannedUnits = workOrders.reduce((a, w) => a + Number(w.planned_qty || 0), 0);
  const totalCompletedUnits = workOrders.reduce((a, w) => a + Number(w.completed_qty || 0), 0);

  const openNcrs = ncrs.filter(n => n.status !== 'Closed').length;
  const openCapas = capas.filter(c => c.status !== 'Closed' && c.status !== 'Verified').length;

  const inventoryValue = Math.round(
    inventory.reduce((a, i) => a + Number(i.on_hand || 0) * Number(i.unit_cost || 0), 0)
  );
  const lowStockCount = inventory.filter(i => Number(i.on_hand) < Number(i.safety_stock)).length;

  const avgOtif =
    suppliers.length > 0
      ? Number((suppliers.reduce((a, s) => a + Number(s.otif_rate || 0), 0) / suppliers.length).toFixed(1))
      : 0;
  const delayedShipments = shipments.filter(s => s.status === 'Delayed').length;
  const openRmas = rmas.filter(r => r.stage !== 'Resolved').length;

  const projectProgressChart = projects.map(p => ({
    code: String(p.code).replace('PRG-2026-', '#'),
    name: p.name,
    actual: Number(p.progress || 0),
    planned: Number(p.planned_progress || 0),
  }));

  const statusBreakdown = [
    {name: 'Active', value: projects.filter(p => p.status === 'Active').length, color: '#2563EB'},
    {name: 'Completed', value: completedProjects, color: '#15803D'},
    {name: 'At Risk', value: projects.filter(p => p.status === 'At Risk').length, color: '#D97706'},
    {name: 'Delayed', value: delayedProjects, color: '#DC2626'},
  ].filter(s => s.value > 0);

  res.json({
    kpis: {
      totalProjects,
      activeProjects,
      completedProjects,
      delayedProjects,
      avgProgress,
      avgYield,
      totalPlannedUnits,
      totalCompletedUnits,
      openNcrs,
      openCapas,
      inventoryValue,
      lowStockCount,
      avgOtif,
      delayedShipments,
      openRmas,
      supplierCount: suppliers.length,
    },
    projectProgressChart,
    statusBreakdown,
    productionTrend: [
      {month: 'Jul', output: 4120, target: 4200, defectRate: 1.9},
      {month: 'Aug', output: 4380, target: 4300, defectRate: 1.6},
      {month: 'Sep', output: 4290, target: 4400, defectRate: 1.7},
      {month: 'Oct', output: 4610, target: 4500, defectRate: 1.4},
      {month: 'Nov', output: 4790, target: 4650, defectRate: 1.2},
      {month: 'Dec', output: totalCompletedUnits || 5160, target: totalPlannedUnits || 4870, defectRate: 1.1},
    ],
    milestones,
    activities,
  });
});

// =========================================================
// PROJECTS & PRODUCTION
// =========================================================
router.get('/projects', (req, res) => {
  const search = asString(req.query.search).toLowerCase();
  const status = asString(req.query.status);
  const priority = asString(req.query.priority);

  let rows = db.prepare('SELECT * FROM projects ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  if (search) {
    rows = rows.filter(
      r =>
        String(r.name).toLowerCase().includes(search) ||
        String(r.code).toLowerCase().includes(search) ||
        String(r.customer).toLowerCase().includes(search) ||
        String(r.manager).toLowerCase().includes(search)
    );
  }
  if (status && status !== 'All') rows = rows.filter(r => r.status === status);
  if (priority && priority !== 'All') rows = rows.filter(r => r.priority === priority);
  res.json({projects: rows});
});

router.post('/projects', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const name = asString(req.body?.name);
  const customer = asString(req.body?.customer);
  const manager = asString(req.body?.manager);
  if (!name || !customer || !manager) {
    res.status(400).json({error: 'Project name, customer, and manager are required.'});
    return;
  }
  const code = asString(req.body?.code) || `PRG-2026-${Math.floor(100 + Math.random() * 899)}`;
  const siteCode = asString(req.body?.site_code, 'DE-01');
  const priority = asString(req.body?.priority, 'Medium');
  const status = asString(req.body?.status, 'Active');
  const progress = Math.max(0, Math.min(100, Math.round(asNumber(req.body?.progress, 0))));
  const plannedProgress = Math.max(0, Math.min(100, Math.round(asNumber(req.body?.planned_progress, progress))));
  const startDate = asString(req.body?.start_date, new Date().toISOString().slice(0, 10));
  const targetDate = asString(req.body?.target_date, '2027-06-30');
  const budgetUsd = Math.max(0, asNumber(req.body?.budget_usd, 0));
  const description = asString(req.body?.description);
  const prototypeStatus = asString(req.body?.prototype_status, 'Concept Review');

  try {
    const info = db
      .prepare(
        `INSERT INTO projects (code, name, customer, manager, site_code, priority, status, progress, planned_progress, start_date, target_date, budget_usd, description, prototype_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(code, name, customer, manager, siteCode, priority, status, progress, plannedProgress, startDate, targetDate, budgetUsd, description, prototypeStatus);
    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid);
    logActivity('Projects', `Created project ${code} — ${name}.`, actorName(req));
    res.status(201).json({project: created});
  } catch (err) {
    res.status(409).json({error: 'Project code already exists or invalid payload.'});
  }
});

router.put('/projects/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({error: 'Invalid project ID.'});
    return;
  }
  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({error: 'Project not found.'});
    return;
  }

  const name = asString(req.body?.name, String(existing.name));
  const customer = asString(req.body?.customer, String(existing.customer));
  const manager = asString(req.body?.manager, String(existing.manager));
  const siteCode = asString(req.body?.site_code, String(existing.site_code));
  const priority = asString(req.body?.priority, String(existing.priority));
  const status = asString(req.body?.status, String(existing.status));
  const progress = Math.max(0, Math.min(100, Math.round(asNumber(req.body?.progress, Number(existing.progress)))));
  const plannedProgress = Math.max(0, Math.min(100, Math.round(asNumber(req.body?.planned_progress, Number(existing.planned_progress)))));
  const targetDate = asString(req.body?.target_date, String(existing.target_date));
  const budgetUsd = Math.max(0, asNumber(req.body?.budget_usd, Number(existing.budget_usd)));
  const description = asString(req.body?.description, String(existing.description));
  const prototypeStatus = asString(req.body?.prototype_status, String(existing.prototype_status));

  db.prepare(
    `UPDATE projects
     SET name=?, customer=?, manager=?, site_code=?, priority=?, status=?, progress=?, planned_progress=?, target_date=?, budget_usd=?, description=?, prototype_status=?
     WHERE id=?`
  ).run(name, customer, manager, siteCode, priority, status, progress, plannedProgress, targetDate, budgetUsd, description, prototypeStatus, id);

  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  logActivity('Projects', `Updated project ${String(existing.code)} (${status}, ${progress}%).`, actorName(req));
  res.json({project: updated});
});

router.delete('/projects/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({error: 'Invalid project ID.'});
    return;
  }
  const existing = db.prepare('SELECT code FROM projects WHERE id = ?').get(id) as {code: string} | undefined;
  if (!existing) {
    res.status(404).json({error: 'Project not found.'});
    return;
  }
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  logActivity('Projects', `Deleted project ${existing.code}.`, actorName(req));
  res.json({ok: true});
});

router.get('/projects/:id/details', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({error: 'Invalid project ID.'});
    return;
  }
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!project) {
    res.status(404).json({error: 'Project not found.'});
    return;
  }
  const milestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY due_date ASC').all(id);
  const bom = db.prepare('SELECT * FROM project_bom WHERE project_id = ? ORDER BY id ASC').all(id);
  const ecos = db.prepare('SELECT * FROM project_ecos WHERE project_id = ? ORDER BY id DESC').all(id);
  const workOrders = db.prepare('SELECT * FROM work_orders WHERE project_id = ? ORDER BY id DESC').all(id);
  const documents = db.prepare('SELECT * FROM documents ORDER BY id DESC LIMIT 6').all();
  res.json({project, milestones, bom, ecos, workOrders, documents});
});

router.post('/projects/:id/milestones', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({error: 'Invalid project ID.'});
  const title = asString(req.body?.title);
  if (!title) return res.status(400).json({error: 'Milestone title is required.'});
  const phase = asString(req.body?.phase, 'Phase 1');
  const owner = asString(req.body?.owner, actorName(req));
  const dueDate = asString(req.body?.due_date, '2027-01-31');
  const status = asString(req.body?.status, 'Planned');
  const completion = Math.max(0, Math.min(100, Math.round(asNumber(req.body?.completion, status === 'Completed' ? 100 : 0))));
  const info = db
    .prepare('INSERT INTO project_milestones (project_id, phase, title, owner, due_date, status, completion) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(projectId, phase, title, owner, dueDate, status, completion);
  res.status(201).json({milestone: db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/milestones/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid milestone ID.'});
  const existing = db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Milestone not found.'});
  const status = asString(req.body?.status, String(existing.status));
  const completion = Math.max(0, Math.min(100, Math.round(asNumber(req.body?.completion, status === 'Completed' ? 100 : Number(existing.completion)))));
  db.prepare('UPDATE project_milestones SET status=?, completion=? WHERE id=?').run(status, completion, id);
  res.json({milestone: db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(id)});
});

router.post('/projects/:id/ecos', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({error: 'Invalid project ID.'});
  const title = asString(req.body?.title);
  const reason = asString(req.body?.reason);
  if (!title || !reason) return res.status(400).json({error: 'ECO title and reason are required.'});
  const ecoNumber = asString(req.body?.eco_number) || `ECO-2026-${Math.floor(200 + Math.random() * 799)}`;
  const owner = asString(req.body?.owner, actorName(req));
  const effectiveDate = asString(req.body?.effective_date, new Date().toISOString().slice(0, 10));
  const info = db
    .prepare('INSERT INTO project_ecos (project_id, eco_number, title, reason, status, owner, effective_date) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(projectId, ecoNumber, title, reason, 'Pending Review', owner, effectiveDate);
  logActivity('Projects', `Submitted ${ecoNumber}: ${title}.`, actorName(req));
  res.status(201).json({eco: db.prepare('SELECT * FROM project_ecos WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/ecos/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid ECO ID.'});
  const status = asString(req.body?.status, 'Approved');
  db.prepare('UPDATE project_ecos SET status=? WHERE id=?').run(status, id);
  res.json({eco: db.prepare('SELECT * FROM project_ecos WHERE id = ?').get(id)});
});

router.post('/projects/:id/bom', verifySameOrigin, (req, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({error: 'Invalid project ID.'});
  const partNumber = asString(req.body?.part_number);
  const description = asString(req.body?.description);
  if (!partNumber || !description) return res.status(400).json({error: 'Part number and description are required.'});
  const info = db
    .prepare('INSERT INTO project_bom (project_id, part_number, description, category, quantity, unit_cost, supplier_name, revision) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(projectId, partNumber, description, asString(req.body?.category, 'Electronics'), Math.max(1, asNumber(req.body?.quantity, 1)), Math.max(0, asNumber(req.body?.unit_cost, 0)), asString(req.body?.supplier_name, 'TBD'), asString(req.body?.revision, 'Rev A'));
  res.status(201).json({item: db.prepare('SELECT * FROM project_bom WHERE id = ?').get(info.lastInsertRowid)});
});

router.get('/production/work-orders', (_req, res) => {
  const workOrders = db
    .prepare(
      `SELECT w.*, p.code as project_code, p.name as project_name
       FROM work_orders w
       LEFT JOIN projects p ON p.id = w.project_id
       ORDER BY w.id DESC`
    )
    .all();
  const capacity = [
    {site: 'DE-01 Stuttgart', activeLines: 12, utilization: 88, oee: 92.4, fpy: 98.7},
    {site: 'US-02 Austin', activeLines: 8, utilization: 91, oee: 93.1, fpy: 99.1},
    {site: 'MY-03 Penang', activeLines: 10, utilization: 76, oee: 90.8, fpy: 96.8},
    {site: 'MX-04 Monterrey', activeLines: 9, utilization: 84, oee: 89.2, fpy: 98.5},
  ];
  res.json({workOrders, capacity});
});

router.post('/production/work-orders', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const productName = asString(req.body?.product_name);
  const lineName = asString(req.body?.line_name);
  if (!productName || !lineName) return res.status(400).json({error: 'Product name and production line are required.'});
  const woNumber = asString(req.body?.wo_number) || `WO-2026-${Math.floor(600 + Math.random() * 399)}`;
  const plannedQty = Math.max(1, Math.round(asNumber(req.body?.planned_qty, 100)));
  const siteCode = asString(req.body?.site_code, 'DE-01');
  const projectId = req.body?.project_id ? parseId(String(req.body.project_id)) : null;
  const info = db
    .prepare(
      `INSERT INTO work_orders (wo_number, project_id, line_name, site_code, product_name, planned_qty, completed_qty, scrap_qty, yield_rate, status, scheduled_date)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, 99.0, 'Scheduled', ?)`
    )
    .run(woNumber, projectId, lineName, siteCode, productName, plannedQty, asString(req.body?.scheduled_date, new Date().toISOString().slice(0, 10)));
  logActivity('Production', `Scheduled work order ${woNumber} on ${lineName}.`, actorName(req));
  res.status(201).json({workOrder: db.prepare('SELECT * FROM work_orders WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/production/work-orders/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid work order ID.'});
  const existing = db.prepare('SELECT * FROM work_orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Work order not found.'});
  const status = asString(req.body?.status, String(existing.status));
  const completedQty = Math.max(0, Math.min(Number(existing.planned_qty), Math.round(asNumber(req.body?.completed_qty, Number(existing.completed_qty)))));
  const scrapQty = Math.max(0, Math.round(asNumber(req.body?.scrap_qty, Number(existing.scrap_qty))));
  const yieldRate = completedQty + scrapQty > 0 ? Number(((completedQty / (completedQty + scrapQty)) * 100).toFixed(1)) : Number(existing.yield_rate);
  db.prepare('UPDATE work_orders SET status=?, completed_qty=?, scrap_qty=?, yield_rate=? WHERE id=?').run(status, completedQty, scrapQty, yieldRate, id);
  logActivity('Production', `Updated ${String(existing.wo_number)} (${status}, ${completedQty}/${String(existing.planned_qty)}).`, actorName(req));
  res.json({workOrder: db.prepare('SELECT * FROM work_orders WHERE id = ?').get(id)});
});

// =========================================================
// QUALITY & COMPLIANCE
// =========================================================
router.get('/quality/overview', (_req, res) => {
  const ncrs = db.prepare('SELECT * FROM ncrs ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const capas = db.prepare('SELECT * FROM capas ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const certs = db.prepare('SELECT * FROM certifications ORDER BY expiry_date ASC').all() as Array<Record<string, unknown>>;
  const audits = db.prepare('SELECT * FROM quality_audits ORDER BY audit_date DESC').all() as Array<Record<string, unknown>>;

  res.json({
    kpis: {
      totalInspections: 14820,
      openNcrs: ncrs.filter(n => n.status !== 'Closed').length,
      openCapas: capas.filter(c => c.status !== 'Closed' && c.status !== 'Verified').length,
      firstPassYield: 98.6,
      defectRate: 1.4,
      auditCompliance: 96.4,
      cpkAvg: 1.62,
      gageRnR: 8.4,
    },
    defectTrend: [
      {month: 'Jul', fpy: 97.6, defectPpm: 2400},
      {month: 'Aug', fpy: 97.9, defectPpm: 2100},
      {month: 'Sep', fpy: 98.1, defectPpm: 1900},
      {month: 'Oct', fpy: 98.3, defectPpm: 1700},
      {month: 'Nov', fpy: 98.5, defectPpm: 1500},
      {month: 'Dec', fpy: 98.6, defectPpm: 1400},
    ],
    spcData: [
      {sample: 'S1', value: 1.002, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S2', value: 0.998, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S3', value: 1.004, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S4', value: 1.009, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S5', value: 0.996, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S6', value: 1.001, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S7', value: 1.005, ucl: 1.015, lcl: 0.985, mean: 1.0},
      {sample: 'S8', value: 0.999, ucl: 1.015, lcl: 0.985, mean: 1.0},
    ],
    pareto: [
      {reason: 'Solder Voiding', count: 38},
      {reason: 'Dimensional Burr', count: 24},
      {reason: 'Pin Oxidation', count: 16},
      {reason: 'Marking Contrast', count: 11},
      {reason: 'Torque Variance', count: 7},
    ],
    ncrs,
    capas,
    certifications: certs,
    audits,
  });
});

router.post('/quality/ncrs', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const title = asString(req.body?.title);
  const assignedTo = asString(req.body?.assigned_to);
  if (!title || !assignedTo) return res.status(400).json({error: 'NCR title and assignee are required.'});
  const ncrNumber = `NCR-2026-${Math.floor(100 + Math.random() * 899)}`;
  const info = db
    .prepare(
      `INSERT INTO ncrs (ncr_number, title, description, site_code, line_name, severity, category, assigned_to, status, due_date, root_cause)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      ncrNumber,
      title,
      asString(req.body?.description),
      asString(req.body?.site_code, 'DE-01'),
      asString(req.body?.line_name, 'Line A2'),
      asString(req.body?.severity, 'Medium'),
      asString(req.body?.category, 'Process'),
      assignedTo,
      asString(req.body?.status, 'Open'),
      asString(req.body?.due_date, '2027-01-15'),
      asString(req.body?.root_cause)
    );
  logActivity('Quality', `Created ${ncrNumber}: ${title}.`, actorName(req));
  res.status(201).json({ncr: db.prepare('SELECT * FROM ncrs WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/quality/ncrs/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid NCR ID.'});
  const existing = db.prepare('SELECT * FROM ncrs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'NCR not found.'});
  const status = asString(req.body?.status, String(existing.status));
  const rootCause = asString(req.body?.root_cause, String(existing.root_cause));
  db.prepare('UPDATE ncrs SET status=?, root_cause=? WHERE id=?').run(status, rootCause, id);
  logActivity('Quality', `Updated ${String(existing.ncr_number)} to ${status}.`, actorName(req));
  res.json({ncr: db.prepare('SELECT * FROM ncrs WHERE id = ?').get(id)});
});

router.delete('/quality/ncrs/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid NCR ID.'});
  db.prepare('DELETE FROM ncrs WHERE id = ?').run(id);
  res.json({ok: true});
});

router.post('/quality/capas', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const title = asString(req.body?.title);
  const owner = asString(req.body?.owner, actorName(req));
  if (!title) return res.status(400).json({error: 'CAPA title is required.'});
  const capaNumber = `CAPA-2026-${Math.floor(100 + Math.random() * 899)}`;
  const ncrId = req.body?.ncr_id ? parseId(String(req.body.ncr_id)) : null;
  const info = db
    .prepare('INSERT INTO capas (capa_number, ncr_id, title, action_type, owner, status, due_date, effectiveness_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(capaNumber, ncrId, title, asString(req.body?.action_type, 'Corrective'), owner, 'Open', asString(req.body?.due_date, '2027-01-30'), asString(req.body?.effectiveness_notes));
  logActivity('Quality', `Created ${capaNumber}: ${title}.`, actorName(req));
  res.status(201).json({capa: db.prepare('SELECT * FROM capas WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/quality/capas/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid CAPA ID.'});
  const existing = db.prepare('SELECT * FROM capas WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'CAPA not found.'});
  db.prepare('UPDATE capas SET status=?, effectiveness_notes=? WHERE id=?').run(
    asString(req.body?.status, String(existing.status)),
    asString(req.body?.effectiveness_notes, String(existing.effectiveness_notes)),
    id
  );
  res.json({capa: db.prepare('SELECT * FROM capas WHERE id = ?').get(id)});
});

router.post('/quality/certifications', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const standard = asString(req.body?.standard);
  const issuer = asString(req.body?.issuer);
  if (!standard || !issuer) return res.status(400).json({error: 'Standard and issuer are required.'});
  const certNumber = asString(req.body?.cert_number) || `CERT-${Math.floor(1000 + Math.random() * 8999)}`;
  const info = db
    .prepare('INSERT INTO certifications (cert_number, standard, site_code, issuer, issue_date, expiry_date, status, scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(certNumber, standard, asString(req.body?.site_code, 'DE-01'), issuer, asString(req.body?.issue_date, new Date().toISOString().slice(0, 10)), asString(req.body?.expiry_date, '2029-12-31'), asString(req.body?.status, 'Valid'), asString(req.body?.scope, 'General Manufacturing'));
  logActivity('Quality', `Added certification ${standard} (${certNumber}).`, actorName(req));
  res.status(201).json({certification: db.prepare('SELECT * FROM certifications WHERE id = ?').get(info.lastInsertRowid)});
});

router.post('/quality/audits', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const title = asString(req.body?.title);
  if (!title) return res.status(400).json({error: 'Audit title is required.'});
  const auditCode = `AUD-2026-${Math.floor(100 + Math.random() * 899)}`;
  const info = db
    .prepare('INSERT INTO quality_audits (audit_code, title, site_code, auditor, audit_date, findings_count, score, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(auditCode, title, asString(req.body?.site_code, 'DE-01'), asString(req.body?.auditor, 'Internal QA'), asString(req.body?.audit_date, '2027-01-20'), Math.max(0, Math.round(asNumber(req.body?.findings_count, 0))), asNumber(req.body?.score, 0), asString(req.body?.status, 'Scheduled'), asString(req.body?.notes));
  res.status(201).json({audit: db.prepare('SELECT * FROM quality_audits WHERE id = ?').get(info.lastInsertRowid)});
});

// =========================================================
// SUPPLY CHAIN & MATERIALS
// =========================================================
router.get('/supply/overview', (_req, res) => {
  const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const purchaseOrders = db.prepare('SELECT * FROM purchase_orders ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const inventory = db.prepare('SELECT * FROM inventory_items ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const shipments = db.prepare('SELECT * FROM shipments ORDER BY id DESC').all() as Array<Record<string, unknown>>;

  const inventoryValue = Math.round(
    inventory.reduce((a, i) => a + Number(i.on_hand) * Number(i.unit_cost), 0)
  );
  const lowStockItems = inventory.filter(
    i => Number(i.on_hand) < Number(i.safety_stock)
  ).length;
  const nrndEolCount = inventory.filter(
    i => String(i.lifecycle_status) !== 'Active'
  ).length;
  const totalMrpDemand = inventory.reduce(
    (a, i) => a + Number(i.mrp_demand || 0),
    0
  );
  const totalAvailable = inventory.reduce(
    (a, i) => a + Math.max(0, Number(i.on_hand || 0) - Number(i.allocated || 0)),
    0
  );
  const totalPoValue = Math.round(
    purchaseOrders
      .filter(p => p.status !== 'Received')
      .reduce((a, p) => a + Number(p.total_usd || 0), 0)
  );
  const delayedShipments = shipments.filter(s => s.status === 'Delayed').length;
  const avgOtif =
    suppliers.length > 0
      ? Number(
          (
            suppliers.reduce((a, s) => a + Number(s.otif_rate), 0) /
            suppliers.length
          ).toFixed(1)
        )
      : 0;

  const poStatusMap = new Map<string, {count: number; value: number}>();
  for (const po of purchaseOrders) {
    const st = String(po.status || 'Issued');
    const prev = poStatusMap.get(st) || {count: 0, value: 0};
    poStatusMap.set(st, {
      count: prev.count + 1,
      value: prev.value + Number(po.total_usd || 0),
    });
  }
  const poByStatus = Array.from(poStatusMap.entries()).map(([status, info]) => ({
    status,
    count: info.count,
    value: Math.round(info.value),
  }));

  const siteValueMap = new Map<string, number>();
  for (const item of inventory) {
    const site = String(item.site_code || 'DE-01');
    siteValueMap.set(
      site,
      (siteValueMap.get(site) || 0) +
        Number(item.on_hand || 0) * Number(item.unit_cost || 0)
    );
  }
  const inventoryBySite = Array.from(siteValueMap.entries()).map(
    ([site, value]) => ({
      site,
      value: Math.round(value),
    })
  );

  const mrpChart = inventory.map(i => ({
    sku: String(i.sku),
    available: Math.max(0, Number(i.on_hand || 0) - Number(i.allocated || 0)),
    demand: Number(i.mrp_demand || 0),
    safety: Number(i.safety_stock || 0),
  }));

  res.json({
    kpis: {
      totalSuppliers: suppliers.length,
      activePos: purchaseOrders.filter(p => p.status !== 'Received').length,
      totalPoValue,
      totalInventoryItems: inventory.length,
      inventoryValue,
      lowStockItems,
      nrndEolCount,
      totalMrpDemand,
      totalAvailable,
      delayedShipments,
      avgOtif,
    },
    poByStatus,
    inventoryBySite,
    mrpChart,
    suppliers,
    purchaseOrders,
    inventory,
    shipments,
  });
});

router.post('/supply/suppliers', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const name = asString(req.body?.name);
  const category = asString(req.body?.category);
  if (!name || !category) return res.status(400).json({error: 'Supplier name and category are required.'});
  const code = asString(req.body?.code) || `SUP-${Math.floor(200 + Math.random() * 799)}`;
  try {
    const info = db
      .prepare('INSERT INTO suppliers (code, name, category, country, contact_name, contact_email, otif_rate, quality_score, lead_time_days, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(
        code,
        name,
        category,
        asString(req.body?.country, 'Germany'),
        asString(req.body?.contact_name),
        asString(req.body?.contact_email),
        Math.max(0, Math.min(100, asNumber(req.body?.otif_rate, 95))),
        Math.max(0, Math.min(100, asNumber(req.body?.quality_score, 96))),
        Math.max(1, Math.round(asNumber(req.body?.lead_time_days, 14))),
        asString(req.body?.status, 'Approved')
      );
    logActivity('Supply Chain', `Added supplier ${name} (${code}).`, actorName(req));
    res.status(201).json({supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(info.lastInsertRowid)});
  } catch {
    res.status(409).json({error: 'Supplier code already exists.'});
  }
});

router.put('/supply/suppliers/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid supplier ID.'});
  const existing = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Supplier not found.'});
  const name = asString(req.body?.name, String(existing.name));
  db.prepare('UPDATE suppliers SET name=?, category=?, country=?, contact_name=?, contact_email=?, otif_rate=?, quality_score=?, lead_time_days=?, status=? WHERE id=?').run(
    name,
    asString(req.body?.category, String(existing.category)),
    asString(req.body?.country, String(existing.country)),
    asString(req.body?.contact_name, String(existing.contact_name)),
    asString(req.body?.contact_email, String(existing.contact_email)),
    Math.max(0, Math.min(100, asNumber(req.body?.otif_rate, Number(existing.otif_rate)))),
    Math.max(0, Math.min(100, asNumber(req.body?.quality_score, Number(existing.quality_score)))),
    Math.max(1, Math.round(asNumber(req.body?.lead_time_days, Number(existing.lead_time_days)))),
    asString(req.body?.status, String(existing.status)),
    id
  );
  logActivity('Supply Chain', `Updated supplier ${name}.`, actorName(req));
  res.json({supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id)});
});

router.delete('/supply/suppliers/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid supplier ID.'});
  const existing = db.prepare('SELECT name, code FROM suppliers WHERE id = ?').get(id) as {name: string; code: string} | undefined;
  if (!existing) return res.status(404).json({error: 'Supplier not found.'});
  db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
  logActivity('Supply Chain', `Deleted supplier ${existing.name} (${existing.code}).`, actorName(req));
  res.json({ok: true});
});

router.post('/supply/purchase-orders', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const supplierName = asString(req.body?.supplier_name);
  const itemSummary = asString(req.body?.item_summary);
  if (!supplierName || !itemSummary) return res.status(400).json({error: 'Supplier and item summary are required.'});
  const poNumber = `PO-2026-${Math.floor(1000 + Math.random() * 8999)}`;
  const supplierRow = db.prepare('SELECT id FROM suppliers WHERE name = ?').get(supplierName) as {id: number} | undefined;
  const supplierId = req.body?.supplier_id ? parseId(String(req.body.supplier_id)) : supplierRow?.id || null;
  const info = db
    .prepare('INSERT INTO purchase_orders (po_number, supplier_id, supplier_name, item_summary, site_code, total_usd, order_date, expected_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(poNumber, supplierId, supplierName, itemSummary, asString(req.body?.site_code, 'DE-01'), Math.max(0, asNumber(req.body?.total_usd, 0)), new Date().toISOString().slice(0, 10), asString(req.body?.expected_date, '2027-01-20'), asString(req.body?.status, 'Issued'));
  logActivity('Supply Chain', `Created ${poNumber} with ${supplierName}.`, actorName(req));
  res.status(201).json({purchaseOrder: db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(info.lastInsertRowid)});
});

router.put('/supply/purchase-orders/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid PO ID.'});
  const existing = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Purchase order not found.'});
  const supplierName = asString(req.body?.supplier_name, String(existing.supplier_name));
  const status = asString(req.body?.status, String(existing.status));
  db.prepare('UPDATE purchase_orders SET supplier_name=?, item_summary=?, site_code=?, total_usd=?, expected_date=?, status=? WHERE id=?').run(
    supplierName,
    asString(req.body?.item_summary, String(existing.item_summary)),
    asString(req.body?.site_code, String(existing.site_code)),
    Math.max(0, asNumber(req.body?.total_usd, Number(existing.total_usd))),
    asString(req.body?.expected_date, String(existing.expected_date)),
    status,
    id
  );
  logActivity('Supply Chain', `Updated ${String(existing.po_number)} (${status}).`, actorName(req));
  res.json({purchaseOrder: db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id)});
});

router.patch('/supply/purchase-orders/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid PO ID.'});
  const existing = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Purchase order not found.'});
  const status = asString(req.body?.status, String(existing.status));
  db.prepare('UPDATE purchase_orders SET status=? WHERE id=?').run(status, id);
  logActivity('Supply Chain', `Updated ${String(existing.po_number)} status to ${status}.`, actorName(req));
  res.json({purchaseOrder: db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id)});
});

router.delete('/supply/purchase-orders/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid PO ID.'});
  const existing = db.prepare('SELECT po_number FROM purchase_orders WHERE id = ?').get(id) as {po_number: string} | undefined;
  if (!existing) return res.status(404).json({error: 'Purchase order not found.'});
  db.prepare('DELETE FROM purchase_orders WHERE id = ?').run(id);
  logActivity('Supply Chain', `Deleted purchase order ${existing.po_number}.`, actorName(req));
  res.json({ok: true});
});

router.post('/supply/inventory', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const sku = asString(req.body?.sku).toUpperCase();
  const name = asString(req.body?.name);
  if (!sku || !name) return res.status(400).json({error: 'SKU and material name are required.'});
  try {
    const info = db
      .prepare('INSERT INTO inventory_items (sku, name, category, warehouse, site_code, on_hand, safety_stock, allocated, unit_cost, lifecycle_status, alternate_sku, reorder_lead_days, mrp_demand) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(
        sku,
        name,
        asString(req.body?.category, 'Electronics'),
        asString(req.body?.warehouse, 'WH-DE-A'),
        asString(req.body?.site_code, 'DE-01'),
        Math.max(0, Math.round(asNumber(req.body?.on_hand, 0))),
        Math.max(0, Math.round(asNumber(req.body?.safety_stock, 50))),
        Math.max(0, Math.round(asNumber(req.body?.allocated, 0))),
        Math.max(0, asNumber(req.body?.unit_cost, 10)),
        asString(req.body?.lifecycle_status, 'Active'),
        asString(req.body?.alternate_sku),
        Math.max(1, Math.round(asNumber(req.body?.reorder_lead_days, 14))),
        Math.max(0, Math.round(asNumber(req.body?.mrp_demand, 100)))
      );
    logActivity('Supply Chain', `Added inventory SKU ${sku} — ${name}.`, actorName(req));
    res.status(201).json({item: db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(info.lastInsertRowid)});
  } catch {
    res.status(409).json({error: 'SKU already exists.'});
  }
});

router.put('/supply/inventory/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid inventory ID.'});
  const existing = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Inventory item not found.'});
  db.prepare(
    'UPDATE inventory_items SET name=?, category=?, warehouse=?, site_code=?, on_hand=?, safety_stock=?, allocated=?, unit_cost=?, lifecycle_status=?, alternate_sku=?, reorder_lead_days=?, mrp_demand=? WHERE id=?'
  ).run(
    asString(req.body?.name, String(existing.name)),
    asString(req.body?.category, String(existing.category)),
    asString(req.body?.warehouse, String(existing.warehouse)),
    asString(req.body?.site_code, String(existing.site_code)),
    Math.max(0, Math.round(asNumber(req.body?.on_hand, Number(existing.on_hand)))),
    Math.max(0, Math.round(asNumber(req.body?.safety_stock, Number(existing.safety_stock)))),
    Math.max(0, Math.round(asNumber(req.body?.allocated, Number(existing.allocated)))),
    Math.max(0, asNumber(req.body?.unit_cost, Number(existing.unit_cost))),
    asString(req.body?.lifecycle_status, String(existing.lifecycle_status)),
    asString(req.body?.alternate_sku, String(existing.alternate_sku)),
    Math.max(1, Math.round(asNumber(req.body?.reorder_lead_days, Number(existing.reorder_lead_days)))),
    Math.max(0, Math.round(asNumber(req.body?.mrp_demand, Number(existing.mrp_demand)))),
    id
  );
  logActivity('Supply Chain', `Updated SKU ${String(existing.sku)}.`, actorName(req));
  res.json({item: db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id)});
});

router.patch('/supply/inventory/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid inventory ID.'});
  const existing = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Item not found.'});
  const nextOnHand = Math.max(0, Math.round(asNumber(req.body?.on_hand, Number(existing.on_hand))));
  db.prepare('UPDATE inventory_items SET on_hand=?, allocated=?, safety_stock=?, lifecycle_status=?, alternate_sku=? WHERE id=?').run(
    nextOnHand,
    Math.max(0, Math.round(asNumber(req.body?.allocated, Number(existing.allocated)))),
    Math.max(0, Math.round(asNumber(req.body?.safety_stock, Number(existing.safety_stock)))),
    asString(req.body?.lifecycle_status, String(existing.lifecycle_status)),
    asString(req.body?.alternate_sku, String(existing.alternate_sku)),
    id
  );
  logActivity('Supply Chain', `Adjusted stock for ${String(existing.sku)} to ${nextOnHand} units.`, actorName(req));
  res.json({item: db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id)});
});

router.delete('/supply/inventory/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid inventory ID.'});
  const existing = db.prepare('SELECT sku FROM inventory_items WHERE id = ?').get(id) as {sku: string} | undefined;
  if (!existing) return res.status(404).json({error: 'Inventory item not found.'});
  db.prepare('DELETE FROM inventory_items WHERE id = ?').run(id);
  logActivity('Supply Chain', `Removed SKU ${existing.sku} from inventory.`, actorName(req));
  res.json({ok: true});
});

router.post('/supply/shipments', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const poNumber = asString(req.body?.po_number);
  const carrier = asString(req.body?.carrier);
  const origin = asString(req.body?.origin);
  const destination = asString(req.body?.destination);
  if (!poNumber || !carrier || !origin || !destination) {
    return res.status(400).json({error: 'PO number, carrier, origin, and destination are required.'});
  }
  const trackingCode = asString(req.body?.tracking_code) || `SHP-2026-${Math.floor(500 + Math.random() * 499)}`;
  try {
    const info = db
      .prepare('INSERT INTO shipments (tracking_code, po_number, carrier, origin, destination, eta_date, status, delay_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(
        trackingCode,
        poNumber,
        carrier,
        origin,
        destination,
        asString(req.body?.eta_date, '2027-01-15'),
        asString(req.body?.status, 'In Transit'),
        asString(req.body?.delay_reason)
      );
    logActivity('Supply Chain', `Created shipment ${trackingCode} for ${poNumber}.`, actorName(req));
    res.status(201).json({shipment: db.prepare('SELECT * FROM shipments WHERE id = ?').get(info.lastInsertRowid)});
  } catch {
    res.status(409).json({error: 'Tracking code already exists.'});
  }
});

router.patch('/supply/shipments/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid shipment ID.'});
  const existing = db.prepare('SELECT * FROM shipments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Shipment not found.'});
  const status = asString(req.body?.status, String(existing.status));
  db.prepare('UPDATE shipments SET carrier=?, status=?, eta_date=?, delay_reason=? WHERE id=?').run(
    asString(req.body?.carrier, String(existing.carrier)),
    status,
    asString(req.body?.eta_date, String(existing.eta_date)),
    asString(req.body?.delay_reason, String(existing.delay_reason)),
    id
  );
  logActivity('Supply Chain', `Updated shipment ${String(existing.tracking_code)} (${status}).`, actorName(req));
  res.json({shipment: db.prepare('SELECT * FROM shipments WHERE id = ?').get(id)});
});

router.delete('/supply/shipments/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid shipment ID.'});
  const existing = db.prepare('SELECT tracking_code FROM shipments WHERE id = ?').get(id) as {tracking_code: string} | undefined;
  if (!existing) return res.status(404).json({error: 'Shipment not found.'});
  db.prepare('DELETE FROM shipments WHERE id = ?').run(id);
  logActivity('Supply Chain', `Removed shipment ${existing.tracking_code}.`, actorName(req));
  res.json({ok: true});
});

// =========================================================
// AFTER-SALES SERVICE
// =========================================================
router.get('/service/overview', (_req, res) => {
  const rmas = db.prepare('SELECT * FROM rma_cases ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const spareParts = db.prepare('SELECT * FROM spare_parts ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  res.json({
    kpis: {
      totalRmas: rmas.length,
      openRmas: rmas.filter(r => r.stage !== 'Resolved').length,
      inWarranty: rmas.filter(r => r.warranty_status === 'In Warranty' || r.warranty_status === 'Extended Warranty').length,
      lowSpareParts: spareParts.filter(s => Number(s.on_hand) < Number(s.min_level)).length,
      avgTurnaroundDays: 4.2,
    },
    rmas,
    spareParts,
  });
});

router.post('/service/rmas', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const customer = asString(req.body?.customer);
  const productName = asString(req.body?.product_name);
  const issueSummary = asString(req.body?.issue_summary);
  if (!customer || !productName || !issueSummary) return res.status(400).json({error: 'Customer, product, and issue summary are required.'});
  const rmaNumber = `RMA-2026-${Math.floor(400 + Math.random() * 599)}`;
  const info = db
    .prepare('INSERT INTO rma_cases (rma_number, customer, product_serial, product_name, issue_summary, stage, warranty_status, assigned_to, created_date, target_close_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(rmaNumber, customer, asString(req.body?.product_serial, `SN-${Math.floor(10000 + Math.random() * 89999)}`), productName, issueSummary, 'Intake', asString(req.body?.warranty_status, 'In Warranty'), asString(req.body?.assigned_to, actorName(req)), new Date().toISOString().slice(0, 10), asString(req.body?.target_close_date, '2027-01-10'));
  logActivity('Service', `Opened ${rmaNumber} for ${customer}.`, actorName(req));
  res.status(201).json({rma: db.prepare('SELECT * FROM rma_cases WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/service/rmas/:id', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid RMA ID.'});
  const existing = db.prepare('SELECT * FROM rma_cases WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'RMA not found.'});
  const stage = asString(req.body?.stage, String(existing.stage));
  db.prepare('UPDATE rma_cases SET stage=? WHERE id=?').run(stage, id);
  logActivity('Service', `Moved ${String(existing.rma_number)} to ${stage}.`, actorName(req));
  res.json({rma: db.prepare('SELECT * FROM rma_cases WHERE id = ?').get(id)});
});

router.delete('/service/rmas/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid RMA ID.'});
  db.prepare('DELETE FROM rma_cases WHERE id = ?').run(id);
  res.json({ok: true});
});

router.patch('/service/spare-parts/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid spare part ID.'});
  const existing = db.prepare('SELECT * FROM spare_parts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Spare part not found.'});
  const onHand = Math.max(0, Math.round(asNumber(req.body?.on_hand, Number(existing.on_hand))));
  const status = onHand < Number(existing.min_level) ? 'Low Stock' : 'Adequate';
  db.prepare('UPDATE spare_parts SET on_hand=?, status=? WHERE id=?').run(onHand, status, id);
  res.json({sparePart: db.prepare('SELECT * FROM spare_parts WHERE id = ?').get(id)});
});

// =========================================================
// DOCUMENTS & COLLABORATION
// =========================================================
router.get('/documents', (req, res) => {
  const search = asString(req.query.search).toLowerCase();
  const category = asString(req.query.category);
  let docs = db.prepare('SELECT * FROM documents ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  if (search) {
    docs = docs.filter(
      d =>
        String(d.title).toLowerCase().includes(search) ||
        String(d.doc_code).toLowerCase().includes(search) ||
        String(d.file_name).toLowerCase().includes(search)
    );
  }
  if (category && category !== 'All') docs = docs.filter(d => d.category === category);
  const comments = db.prepare('SELECT * FROM document_comments ORDER BY id DESC').all();
  res.json({documents: docs, comments});
});

router.post('/documents', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const title = asString(req.body?.title);
  const fileName = asString(req.body?.file_name);
  if (!title || !fileName) return res.status(400).json({error: 'Document title and file name are required.'});
  const docCode = `DOC-${Math.floor(100 + Math.random() * 899)}`;
  const info = db
    .prepare('INSERT INTO documents (doc_code, title, category, version, owner, status, file_name, file_size, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(docCode, title, asString(req.body?.category, 'Work Instruction'), asString(req.body?.version, 'v1.0'), actorName(req), asString(req.body?.status, 'In Review'), fileName, asString(req.body?.file_size, '1.2 MB'), asString(req.body?.notes));
  logActivity('Documents', `Registered document ${docCode} (${fileName}).`, actorName(req));
  res.status(201).json({document: db.prepare('SELECT * FROM documents WHERE id = ?').get(info.lastInsertRowid)});
});

router.patch('/documents/:id', verifySameOrigin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({error: 'Invalid document ID.'});
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({error: 'Document not found.'});
  db.prepare(`UPDATE documents SET status=?, version=?, updated_at=datetime('now') WHERE id=?`).run(
    asString(req.body?.status, String(existing.status)),
    asString(req.body?.version, String(existing.version)),
    id
  );
  res.json({document: db.prepare('SELECT * FROM documents WHERE id = ?').get(id)});
});

router.post('/documents/:id/comments', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const docId = parseId(req.params.id);
  if (!docId) return res.status(400).json({error: 'Invalid document ID.'});
  const comment = asString(req.body?.comment);
  if (!comment) return res.status(400).json({error: 'Comment cannot be empty.'});
  const info = db
    .prepare('INSERT INTO document_comments (document_id, author_name, comment) VALUES (?, ?, ?)')
    .run(docId, actorName(req), comment);
  res.status(201).json({comment: db.prepare('SELECT * FROM document_comments WHERE id = ?').get(info.lastInsertRowid)});
});

// =========================================================
// ANALYTICS & REPORTS
// =========================================================
router.get('/analytics/summary', (_req, res) => {
  const projects = db.prepare('SELECT code, name, site_code, status, progress, planned_progress, budget_usd FROM projects').all();
  const suppliers = db.prepare('SELECT name, category, otif_rate, quality_score, lead_time_days, status FROM suppliers').all();
  const inventory = db.prepare('SELECT sku, name, site_code, on_hand, safety_stock, unit_cost, lifecycle_status FROM inventory_items').all();
  const shipments = db.prepare('SELECT tracking_code, po_number, carrier, destination, eta_date, status FROM shipments').all();
  const rmas = db.prepare('SELECT rma_number, customer, product_name, stage, warranty_status, created_date FROM rma_cases').all();
  const ncrs = db.prepare('SELECT ncr_number, title, site_code, severity, status, due_date FROM ncrs').all();
  res.json({
    projects,
    suppliers,
    inventory,
    shipments,
    rmas,
    ncrs,
  });
});

// =========================================================
// SETTINGS & ADMIN LOGS
// =========================================================
router.patch('/settings/profile', verifySameOrigin, (req: AuthenticatedRequest, res) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({error: 'Unauthorized.'});
  const name = asString(req.body?.name);
  const department = asString(req.body?.department);
  const siteCode = asString(req.body?.siteCode);
  if (name.length < 2) return res.status(400).json({error: 'Name must be at least 2 characters.'});
  db.prepare('UPDATE users SET name=?, department=?, site_code=? WHERE id=?').run(
    name,
    department || 'Global Manufacturing Operations',
    siteCode || 'DE-01',
    userId
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRecord;
  res.json({user: toSafeUser(updated)});
});

router.post('/settings/password', verifySameOrigin, async (req: AuthenticatedRequest, res) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({error: 'Unauthorized.'});
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 8) {
    res.status(400).json({error: 'New password must be at least 8 characters.'});
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRecord | undefined;
  if (!user) return res.status(404).json({error: 'User not found.'});
  const ok = await bcrypt.compare(currentPassword, user.password_hash);
  if (!ok) return res.status(400).json({error: 'Current password is incorrect.'});
  const newHash = await bcrypt.hash(newPassword, 12);
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(newHash, userId);
  res.json({ok: true, message: 'Password updated successfully.'});
});

router.get('/settings/audit-logs', requireAdmin, (_req: AuthenticatedRequest, res) => {
  const resetRequests = db.prepare('SELECT * FROM password_reset_requests ORDER BY id DESC LIMIT 25').all();
  const inquiries = db.prepare('SELECT * FROM contact_inquiries ORDER BY id DESC LIMIT 25').all();
  res.json({resetRequests, inquiries});
});

export default router;
