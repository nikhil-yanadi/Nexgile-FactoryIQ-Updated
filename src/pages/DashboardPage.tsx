import {ArrowRight, Loader2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {AppShell} from '../components/AppShell';
import {KpiCard, PageHeader, StatusText} from '../components/ui';
import {apiRequest} from '../lib/api';

interface DashboardSummary {
  kpis: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    delayedProjects: number;
    avgProgress: number;
    avgYield: number;
    totalPlannedUnits: number;
    totalCompletedUnits: number;
    openNcrs: number;
    openCapas: number;
    inventoryValue: number;
    lowStockCount: number;
    avgOtif: number;
    delayedShipments: number;
    openRmas: number;
    supplierCount: number;
  };
  projectProgressChart: Array<{
    code: string;
    name: string;
    actual: number;
    planned: number;
  }>;
  statusBreakdown: Array<{name: string; value: number; color: string}>;
  productionTrend: Array<{
    month: string;
    output: number;
    target: number;
    defectRate: number;
  }>;
  milestones: Array<{
    id: number;
    project_code: string;
    project_name: string;
    title: string;
    owner: string;
    due_date: string;
    status: string;
    completion: number;
  }>;
  activities: Array<{
    id: number;
    module: string;
    summary: string;
    actor: string;
    created_at: string;
  }>;
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<DashboardSummary>('/api/dashboard/summary')
      .then(setData)
      .catch(err =>
        setError(err instanceof Error ? err.message : 'Failed to load dashboard.')
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading executive dashboard…</span>
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="Dashboard">
        <div className="p-6 rounded-lg bg-status-err-bg text-status-err text-sm">
          {error || 'Dashboard data unavailable.'}
        </div>
      </AppShell>
    );
  }

  const {kpis} = data;

  return (
    <AppShell title="Executive Dashboard">
      <PageHeader
        eyebrow="Enterprise Overview"
        title="Executive Manufacturing Dashboard"
        description="Real-time operational summary computed directly from your SQLite manufacturing database."
        actions={
          <>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors"
            >
              <span>Manage Projects</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/analytics"
              className="px-4 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium text-ink-primary transition-colors"
            >
              Export Reports
            </Link>
          </>
        }
      />

      {/* Primary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Projects"
          value={kpis.totalProjects}
          subtext={`Overall completion: ${kpis.avgProgress}%`}
          tone="blue"
        />
        <KpiCard
          label="Active Projects"
          value={kpis.activeProjects}
          subtext="Includes active & at-risk programs"
        />
        <KpiCard
          label="Completed Projects"
          value={kpis.completedProjects}
          subtext="Released to series production"
          tone="ok"
        />
        <KpiCard
          label="Delayed Projects"
          value={kpis.delayedProjects}
          subtext="Require schedule recovery"
          tone={kpis.delayedProjects > 0 ? 'err' : 'ok'}
        />
      </section>

      {/* Operational KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Production Yield (FPY)"
          value={`${kpis.avgYield}%`}
          subtext={`${kpis.totalCompletedUnits.toLocaleString()} / ${kpis.totalPlannedUnits.toLocaleString()} units`}
          tone="ok"
        />
        <KpiCard
          label="Open NCR / CAPA"
          value={`${kpis.openNcrs} / ${kpis.openCapas}`}
          subtext="Quality & compliance actions"
          tone={kpis.openNcrs > 0 ? 'warn' : 'ok'}
        />
        <KpiCard
          label="Inventory Value"
          value={`$${(kpis.inventoryValue / 1000).toFixed(1)}k`}
          subtext={`${kpis.lowStockCount} low-stock SKU alerts`}
        />
        <KpiCard
          label="Supplier OTIF"
          value={`${kpis.avgOtif}%`}
          subtext={`${kpis.supplierCount} suppliers · ${kpis.delayedShipments} delayed`}
          tone={kpis.delayedShipments > 0 ? 'warn' : 'ok'}
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink-primary">
              Planned vs Actual Project Progress (%)
            </h2>
            <span className="text-xs text-ink-muted">Live SQLite records</span>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.projectProgressChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="code" tick={{fontSize: 12, fill: '#475569'}} />
                <YAxis domain={[0, 100]} tick={{fontSize: 12, fill: '#475569'}} />
                <Tooltip />
                <Legend wrapperStyle={{fontSize: '12px'}} />
                <Bar dataKey="planned" name="Planned %" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name="Actual %" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
          <h2 className="text-base font-semibold text-ink-primary">
            Portfolio Health Breakdown
          </h2>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.statusBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {data.statusBreakdown.map(entry => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {data.statusBreakdown.map(s => (
              <div key={s.name} className="flex items-center justify-between px-2 py-1 bg-surface-low rounded">
                <span className="text-ink-secondary">{s.name}</span>
                <span className="font-mono font-semibold text-ink-primary tabular-nums">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Production Trend */}
      <section className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-primary">
            Production Output & Quality Defect Trend (6 Months)
          </h2>
          <span className="text-xs text-ink-muted">Units & defect %</span>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.productionTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{fontSize: 12, fill: '#475569'}} />
              <YAxis yAxisId="left" tick={{fontSize: 12, fill: '#475569'}} />
              <YAxis yAxisId="right" orientation="right" tick={{fontSize: 12, fill: '#475569'}} />
              <Tooltip />
              <Legend wrapperStyle={{fontSize: '12px'}} />
              <Line yAxisId="left" type="monotone" dataKey="output" name="Output Units" stroke="#2563EB" strokeWidth={2} />
              <Line yAxisId="left" type="monotone" dataKey="target" name="Target Units" stroke="#64748B" strokeDasharray="4 4" strokeWidth={1.5} />
              <Line yAxisId="right" type="monotone" dataKey="defectRate" name="Defect Rate %" stroke="#DC2626" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Milestones & Recent Activities */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink-primary">
              Upcoming Program Milestones
            </h2>
            <Link to="/projects" className="text-xs font-medium text-brand-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                <tr>
                  <th className="py-3 px-4">Program</th>
                  <th className="py-3 px-4">Milestone</th>
                  <th className="py-3 px-4">Due</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {data.milestones.map(m => (
                  <tr key={m.id} className="hover:bg-surface-low/60">
                    <td className="py-3 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap">
                      {m.project_code}
                    </td>
                    <td className="py-3 px-4 font-medium text-ink-primary">{m.title}</td>
                    <td className="py-3 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap">
                      {m.due_date}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={m.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink-primary">
              Recent Activity Feed
            </h2>
            <span className="text-xs text-ink-muted">{kpis.openRmas} open RMAs</span>
          </div>
          <ul className="divide-y divide-hairline-soft">
            {data.activities.slice(0, 7).map(act => (
              <li key={act.id} className="px-5 py-3.5 space-y-1">
                <div className="text-sm text-ink-primary">{act.summary}</div>
                <div className="text-xs text-ink-muted">
                  {act.module} · {act.actor} ·{' '}
                  <span className="font-mono tabular-nums">
                    {act.created_at.slice(0, 16)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </AppShell>
  );
}
