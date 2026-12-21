import {
  ArrowRight,
  BarChart3,
  FileText,
  FolderKanban,
  Headphones,
  Loader2,
  Lock,
  Settings,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {AppShell} from '../components/AppShell';
import {
  KpiCard,
  NoticeBanner,
  PageHeader,
  StatusText,
} from '../components/ui';
import {apiRequest, type UserProfile} from '../lib/api';

interface UserOverview {
  user: UserProfile;
  stats: {
    activeProjects: number | null;
    totalProjects: number | null;
    activeWorkOrders: number | null;
    openNcrs: number | null;
    activePos: number | null;
    lowStockItems: number | null;
    inventoryValue: number | null;
    openRmas: number | null;
    totalDocuments: number | null;
    totalModules: number;
  };
  featuredProjects: Array<{
    id: number;
    code: string;
    name: string;
    status: string;
    progress: number;
    target_date: string;
    manager: string;
  }>;
  activities: Array<{
    id: number;
    module: string;
    summary: string;
    actor: string;
    created_at: string;
  }>;
}

const MODULE_CARDS = [
  {
    key: 'projects',
    title: 'Projects & Production',
    desc: 'Track manufacturing projects, milestones, BOM, ECOs, and work orders.',
    to: '/projects',
    icon: FolderKanban,
  },
  {
    key: 'quality',
    title: 'Quality & Compliance',
    desc: 'Manage NCRs, CAPA workflows, SPC trends, audits, and certifications.',
    to: '/quality',
    icon: ShieldCheck,
  },
  {
    key: 'supply-chain',
    title: 'Supply Chain & Materials',
    desc: 'Oversee suppliers, purchase orders, MRP stock, and inbound shipments.',
    to: '/supply-chain',
    icon: Truck,
  },
  {
    key: 'service',
    title: 'After-Sales Service',
    desc: 'Handle RMA return stages, warranty tracking, and spare parts inventory.',
    to: '/service',
    icon: Headphones,
  },
  {
    key: 'documents',
    title: 'Documents & Collaboration',
    desc: 'Access SOPs, engineering drawings, revisions, and team review threads.',
    to: '/documents',
    icon: FileText,
  },
  {
    key: 'analytics',
    title: 'Analytics & Reports',
    desc: 'Inspect cross-plant KPIs, OTIF performance, and downloadable CSV reports.',
    to: '/analytics',
    icon: BarChart3,
  },
];

export function UserDashboardPage() {
  const [data, setData] = useState<UserOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<UserOverview>('/api/user/overview')
      .then(setData)
      .catch(err =>
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your workspace dashboard.'
        )
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppShell title="User Dashboard">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading your workspace…</span>
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="User Dashboard">
        <NoticeBanner
          tone="error"
          message={error || 'Workspace data unavailable.'}
        />
      </AppShell>
    );
  }

  const {user, stats} = data;
  const isAdmin = user.role === 'Administrator';
  const hasAccess = (key: string) =>
    isAdmin || user.permissions.includes(key);

  const statForModule = (key: string): string | null => {
    if (key === 'projects' && stats.activeProjects !== null)
      return `${stats.activeProjects} active projects`;
    if (key === 'quality' && stats.openNcrs !== null)
      return `${stats.openNcrs} open NCRs`;
    if (key === 'supply-chain' && stats.activePos !== null)
      return `${stats.activePos} active POs`;
    if (key === 'service' && stats.openRmas !== null)
      return `${stats.openRmas} open RMAs`;
    if (key === 'documents' && stats.totalDocuments !== null)
      return `${stats.totalDocuments} documents`;
    if (key === 'analytics') return 'Live SQLite reports';
    return null;
  };

  return (
    <AppShell title="User Dashboard">
      <PageHeader
        eyebrow={`${user.role} Workspace · ${user.siteCode}`}
        title={`Welcome back, ${user.name}`}
        description={`${user.department}. Access your authorized FactoryIQ modules, monitor active operations, and manage your account profile.`}
        actions={
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium text-ink-primary"
          >
            <Settings className="w-4 h-4" />
            <span>Profile & Password</span>
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Authorized Modules"
          value={stats.totalModules}
          subtext={`Role: ${user.role}`}
          tone="blue"
        />
        <KpiCard
          label="Active Projects"
          value={stats.activeProjects ?? '—'}
          subtext={
            stats.activeWorkOrders !== null
              ? `${stats.activeWorkOrders} active work orders`
              : 'Module restricted'
          }
        />
        <KpiCard
          label="Open Quality NCRs"
          value={stats.openNcrs ?? '—'}
          subtext={
            stats.openNcrs !== null ? 'Requiring action' : 'Module restricted'
          }
          tone={
            stats.openNcrs !== null && stats.openNcrs > 0 ? 'warn' : 'neutral'
          }
        />
        <KpiCard
          label="Low-Stock Alerts"
          value={stats.lowStockItems ?? '—'}
          subtext={
            stats.activePos !== null
              ? `${stats.activePos} active purchase orders`
              : 'Module restricted'
          }
          tone={
            stats.lowStockItems !== null && stats.lowStockItems > 0
              ? 'err'
              : 'neutral'
          }
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-ink-primary">
          Your FactoryIQ Modules
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {MODULE_CARDS.map(card => {
            const Icon = card.icon;
            const allowed = hasAccess(card.key);
            const statLine = statForModule(card.key);
            if (!allowed) {
              return (
                <div
                  key={card.key}
                  className="bg-surface-low border border-hairline-soft rounded-lg p-5 space-y-2 opacity-75"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-md bg-slate-200 flex items-center justify-center text-ink-muted">
                      <Icon className="w-4 h-4" />
                    </div>
                    <Lock className="w-4 h-4 text-ink-muted" />
                  </div>
                  <div className="font-semibold text-sm text-ink-secondary">
                    {card.title}
                  </div>
                  <p className="text-xs text-ink-muted">
                    Access restricted by your Administrator.
                  </p>
                </div>
              );
            }
            return (
              <Link
                key={card.key}
                to={card.to}
                className="group bg-surface-card border border-hairline-soft hover:border-brand-600/50 rounded-lg p-5 space-y-2.5 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-md bg-brand-600/10 flex items-center justify-center text-brand-600">
                    <Icon className="w-4 h-4" />
                  </div>
                  {statLine && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {statLine}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-sm text-ink-primary flex items-center justify-between">
                  <span>{card.title}</span>
                  <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-brand-600 transition-colors" />
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {card.desc}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
            <h2 className="text-base font-semibold">
              Recent Operations Feed
            </h2>
            {hasAccess('dashboard') && (
              <Link
                to="/dashboard"
                className="text-xs font-medium text-brand-600 hover:underline"
              >
                Executive Dashboard
              </Link>
            )}
          </div>
          <ul className="divide-y divide-hairline-soft text-sm">
            {data.activities.slice(0, 6).map(a => (
              <li
                key={a.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
              >
                <div className="min-w-0">
                  <span className="font-semibold mr-2">{a.module}</span>
                  <span className="text-ink-secondary">{a.summary}</span>
                </div>
                <span className="font-mono text-xs text-ink-muted shrink-0">
                  {a.created_at.slice(0, 16)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
          <h2 className="text-base font-semibold">Account Summary</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Name</dt>
              <dd className="font-medium text-ink-primary">{user.name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Email</dt>
              <dd className="font-medium text-ink-primary truncate">
                {user.email}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Role</dt>
              <dd className="font-medium text-ink-primary">{user.role}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Plant Site</dt>
              <dd className="font-mono text-xs text-ink-primary">
                {user.siteCode}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Status</dt>
              <dd>
                <StatusText status={user.isActive ? 'Active' : 'Inactive'} />
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Last Sign-In</dt>
              <dd className="font-mono text-xs text-ink-secondary">
                {user.lastLoginAt ? user.lastLoginAt.slice(0, 16) : 'Current'}
              </dd>
            </div>
          </dl>
          <div className="pt-3 border-t border-hairline-soft flex flex-col gap-2">
            <Link
              to="/settings"
              className="w-full py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-center text-sm font-medium"
            >
              Edit Profile & Password
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="w-full py-2 rounded-md border border-hairline hover:bg-surface-low text-center text-sm font-medium text-ink-primary"
              >
                Open Admin Management
              </Link>
            )}
          </div>
        </div>
      </div>

      {data.featuredProjects.length > 0 && (
        <section className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
            <h2 className="text-base font-semibold">Active Projects Snapshot</h2>
            <Link
              to="/projects"
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              Open Projects & Production
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                <tr>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Manager</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Progress</th>
                  <th className="py-3 px-4 text-right">Target Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {data.featuredProjects.map(p => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium">{p.name}</div>
                      <div className="font-mono text-xs text-ink-muted">
                        {p.code}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary">
                      {p.manager}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={p.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {p.progress}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-ink-muted">
                      {p.target_date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AppShell>
  );
}
