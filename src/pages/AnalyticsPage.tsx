import {Download, Loader2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {AppShell} from '../components/AppShell';
import {KpiCard, PageHeader, TabBar, downloadCsv} from '../components/ui';
import {apiRequest} from '../lib/api';

interface AnalyticsPayload {
  projects: Array<Record<string, unknown>>;
  suppliers: Array<Record<string, unknown>>;
  inventory: Array<Record<string, unknown>>;
  shipments: Array<Record<string, unknown>>;
  rmas: Array<Record<string, unknown>>;
  ncrs: Array<Record<string, unknown>>;
}

type ReportKey = 'projects' | 'suppliers' | 'inventory' | 'shipments' | 'ncrs' | 'rmas';

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ReportKey>('projects');

  useEffect(() => {
    apiRequest<AnalyticsPayload>('/api/analytics/summary')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <AppShell title="Analytics & Reports">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading analytics…</span>
        </div>
      </AppShell>
    );
  }

  const rows = data[report];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const totalBudget = data.projects.reduce((a, p) => a + Number(p.budget_usd || 0), 0);
  const invValue = data.inventory.reduce(
    (a, i) => a + Number(i.on_hand || 0) * Number(i.unit_cost || 0),
    0
  );
  const avgOtif =
    data.suppliers.length > 0
      ? (data.suppliers.reduce((a, s) => a + Number(s.otif_rate || 0), 0) / data.suppliers.length).toFixed(1)
      : '0';

  return (
    <AppShell title="Analytics & Reports">
      <PageHeader
        eyebrow="Executive Intelligence"
        title="Executive Analytics & Reports"
        description="Cross-plant reporting derived from live SQLite records with one-click CSV export."
        actions={
          <button
            type="button"
            onClick={() => downloadCsv(`factoryiq-${report}-report.csv`, rows)}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            <span>Export {report.toUpperCase()} CSV</span>
          </button>
        }
      />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Program Budget" value={`$${(totalBudget / 1_000_000).toFixed(2)}M`} subtext={`${data.projects.length} tracked programs`} tone="blue" />
        <KpiCard label="Avg Supplier OTIF" value={`${avgOtif}%`} subtext={`${data.suppliers.length} suppliers`} tone="ok" />
        <KpiCard label="Total Inventory Value" value={`$${(invValue / 1000).toFixed(1)}k`} subtext={`${data.inventory.length} SKU lines`} />
        <KpiCard label="NCR / RMA Volume" value={`${data.ncrs.length} / ${data.rmas.length}`} subtext={`${data.shipments.length} shipments`} tone="warn" />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-3">
          <h2 className="text-base font-semibold">Project Actual vs Planned (%)</h2>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.projects}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="code" tick={{fontSize: 11}} />
                <YAxis domain={[0, 100]} tick={{fontSize: 12}} />
                <Tooltip />
                <Legend wrapperStyle={{fontSize: '12px'}} />
                <Bar dataKey="planned_progress" name="Planned %" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="progress" name="Actual %" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-3">
          <h2 className="text-base font-semibold">Supplier Performance Benchmark (%)</h2>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.suppliers}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{fontSize: 10}} />
                <YAxis domain={[70, 100]} tick={{fontSize: 12}} />
                <Tooltip />
                <Legend wrapperStyle={{fontSize: '12px'}} />
                <Bar dataKey="otif_rate" name="OTIF %" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="quality_score" name="Quality %" fill="#0F766E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <TabBar
          active={report}
          onChange={setReport}
          tabs={[
            {id: 'projects', label: 'Projects', count: data.projects.length},
            {id: 'suppliers', label: 'Suppliers', count: data.suppliers.length},
            {id: 'inventory', label: 'Inventory', count: data.inventory.length},
            {id: 'shipments', label: 'Shipments', count: data.shipments.length},
            {id: 'ncrs', label: 'Quality NCRs', count: data.ncrs.length},
            {id: 'rmas', label: 'Service RMAs', count: data.rmas.length},
          ]}
        />

        <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                <tr>
                  {columns.map(col => (
                    <th key={col} className="py-3 px-4 whitespace-nowrap">
                      {col.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-surface-low/60">
                    {columns.map(col => (
                      <td key={col} className="py-3 px-4 font-mono text-xs text-ink-primary whitespace-nowrap tabular-nums">
                        {String(row[col] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
