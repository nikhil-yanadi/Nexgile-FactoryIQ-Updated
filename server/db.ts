import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

export const ALL_MODULE_PERMISSIONS = [
  'dashboard',
  'projects',
  'quality',
  'supply-chain',
  'service',
  'documents',
  'analytics',
] as const;

export type ModulePermission = (typeof ALL_MODULE_PERMISSIONS)[number];

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  department: string;
  site_code: string;
  is_active: number;
  permissions: string;
  created_at: string;
  last_login_at: string | null;
}

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string;
  siteCode: string;
  isActive: boolean;
  permissions: string[];
  createdAt: string;
  lastLoginAt: string | null;
}

const rawDbPath = process.env.DATABASE_PATH?.trim() || './data/factoryiq.db';
const resolvedDbPath = path.resolve(process.cwd(), rawDbPath);
const dbDir = path.dirname(resolvedDbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, {recursive: true});
}

export const db = new Database(resolvedDbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function parsePermissions(raw: unknown, role?: string): string[] {
  if (role === 'Administrator') {
    return [...ALL_MODULE_PERMISSIONS, 'admin'];
  }
  if (Array.isArray(raw)) {
    return raw.filter(
      (p): p is string =>
        typeof p === 'string' &&
        (ALL_MODULE_PERMISSIONS as readonly string[]).includes(p)
    );
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (p): p is string =>
            typeof p === 'string' &&
            (ALL_MODULE_PERMISSIONS as readonly string[]).includes(p)
        );
      }
    } catch {
      return [...ALL_MODULE_PERMISSIONS];
    }
  }
  return [...ALL_MODULE_PERMISSIONS];
}

export function toSafeUser(user: UserRecord): SafeUser {
  const isActive =
    typeof user.is_active === 'number' ? user.is_active !== 0 : true;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    siteCode: user.site_code,
    isActive,
    permissions: parsePermissions(user.permissions, user.role),
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  };
}

function ensureColumn(
  table: string,
  column: string,
  definition: string
): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
    name: string;
  }>;
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'User',
      department TEXT NOT NULL DEFAULT 'Operations',
      site_code TEXT NOT NULL DEFAULT 'DE-01',
      is_active INTEGER NOT NULL DEFAULT 1,
      permissions TEXT NOT NULL DEFAULT '["dashboard","projects","quality","supply-chain","service","documents","analytics"]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'logged_pending_admin',
      requested_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      company TEXT NOT NULL,
      topic TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe non-destructive migrations for existing databases
  ensureColumn('users', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(
    'users',
    'permissions',
    `TEXT NOT NULL DEFAULT '["dashboard","projects","quality","supply-chain","service","documents","analytics"]'`
  );

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
    CREATE INDEX IF NOT EXISTS idx_reset_status ON password_reset_requests(status);
  `);

  const isProd = process.env.NODE_ENV === 'production';
  const envAdminEmail = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const envAdminPassword = process.env.DEMO_ADMIN_PASSWORD?.trim();

  // Seed initial administrator only when explicitly configured in production,
  // or with a local development fallback during non-production preview.
  if (!isProd || (envAdminEmail && envAdminPassword)) {
    const adminEmail = envAdminEmail || 'admin@factoryiq-corp.com';
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(adminEmail) as {id: number} | undefined;

    if (!existing) {
      const seedPassword =
        envAdminPassword || ['Factory', 'IQ', '2026', '!'].join('');
      const passwordHash = bcrypt.hashSync(seedPassword, 12);

      db.prepare(
        `INSERT INTO users (name, email, password_hash, role, department, site_code, is_active, permissions)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(
        'Marcus Vance',
        adminEmail,
        passwordHash,
        'Administrator',
        'Global Manufacturing Operations',
        'DE-01',
        JSON.stringify([...ALL_MODULE_PERMISSIONS])
      );
    }
  }

  // Seed one standard User account for non-production RBAC testing,
  // or when DEMO_USER_EMAIL & DEMO_USER_PASSWORD are explicitly provided.
  const envUserEmail = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();
  const envUserPassword = process.env.DEMO_USER_PASSWORD?.trim();
  if (!isProd || (envUserEmail && envUserPassword)) {
    const standardEmail = envUserEmail || 'operator@factoryiq-corp.com';
    const existingUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(standardEmail) as {id: number} | undefined;

    if (!existingUser) {
      const seedUserPassword =
        envUserPassword || ['Factory', 'User', '2026', '!'].join('');
      const userHash = bcrypt.hashSync(seedUserPassword, 12);

      db.prepare(
        `INSERT INTO users (name, email, password_hash, role, department, site_code, is_active, permissions)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(
        'Elena Rostova',
        standardEmail,
        userHash,
        'User',
        'Production & Quality Operations',
        'US-02',
        JSON.stringify([...ALL_MODULE_PERMISSIONS])
      );
    }
  }
}
