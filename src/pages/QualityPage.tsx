import {Loader2, Plus, Trash2} from 'lucide-react';
import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {AppShell} from '../components/AppShell';
import {KpiCard, Modal, PageHeader, StatusText, TabBar} from '../components/ui';
import {apiRequest} from '../lib/api';

interface QualityData {
  kpis: {
    totalInspections: number;
    openNcrs: number;
    openCapas: number;
    firstPassYield: number;
    defectRate: number;
    auditCompliance: number;
    cpkAvg: number;
    gageRnR: number;
  };
  defectTrend: Array<{month: string; fpy: number; defectPpm: number}>;
  spcData: Array<{sample: string; value: number; ucl: number; lcl: number; mean: number}>;
  pareto: Array<{reason: string; count: number}>;
  ncrs: Array<{
    id: number;
    ncr_number: string;
    title: string;
    description: string;
    site_code: string;
    line_name: string;
    severity: string;
    category: string;
    assigned_to: string;
    status: string;
    due_date: string;
    root_cause: string;
  }>;
  capas: Array<{
    id: number;
    capa_number: string;
    title: string;
    action_type: string;
    owner: string;
    status: string;
    due_date: string;
    effectiveness_notes: string;
  }>;
  certifications: Array<{
    id: number;
    cert_number: string;
    standard: string;
    site_code: string;
    issuer: string;
    issue_date: string;
    expiry_date: string;
    status: string;
    scope: string;
  }>;
  audits: Array<{
    id: number;
    audit_code: string;
    title: string;
    site_code: string;
    auditor: string;
    audit_date: string;
    findings_count: number;
    score: number;
    status: string;
    notes: string;
  }>;
}

export function QualityPage() {
  const [tab, setTab] = useState<'dashboard' | 'ncr' | 'certs'>('dashboard');
  const [data, setData] = useState<QualityData | null>(null);
  const [loading, setLoading] = useState(true);

  const [ncrModalOpen, setNcrModalOpen] = useState(false);
  const [ncrForm, setNcrForm] = useState({
    title: '',
    description: '',
    site_code: 'DE-01',
    severity: 'Medium',
    assigned_to: 'Lukas Weber',
    due_date: '2027-01-20',
  });

  const [capaModalOpen, setCapaModalOpen] = useState(false);
  const [capaForm, setCapaForm] = useState({
    title: '',
    action_type: 'Corrective',
    owner: 'Lukas Weber',
    due_date: '2027-01-30',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<QualityData>('/api/quality/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const createNcr = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/quality/ncrs', {
      method: 'POST',
      body: JSON.stringify(ncrForm),
    });
    setNcrModalOpen(false);
    setNcrForm({...ncrForm, title: '', description: ''});
    await loadData();
  };

  const updateNcrStatus = async (id: number, status: string) => {
    await apiRequest(`/api/quality/ncrs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({status}),
    });
    await loadData();
  };

  const deleteNcr = async (id: number) => {
    await apiRequest(`/api/quality/ncrs/${id}`, {method: 'DELETE'});
    await loadData();
  };

  const createCapa = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/quality/capas', {
      method: 'POST',
      body: JSON.stringify(capaForm),
    });
    setCapaModalOpen(false);
    setCapaForm({...capaForm, title: ''});
    await loadData();
  };

  const verifyCapa = async (id: number) => {
    await apiRequest(`/api/quality/capas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({status: 'Verified'}),
    });
    await loadData();
  };

  if (loading || !data) {
    return (
      <AppShell title="Quality & Compliance">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading quality management…</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Quality & Compliance">
      <PageHeader
        eyebrow="QMS & Regulatory"
        title="Quality & Compliance Management"
        description="Track first-pass yield, non-conformance reports, CAPA workflows, certifications, audits, and SPC controls."
        actions={
          <>
            <button
              type="button"
              onClick={() => setNcrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>New NCR</span>
            </button>
            <button
              type="button"
              onClick={() => setCapaModalOpen(true)}
              className="px-4 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium"
            >
              New CAPA
            </button>
          </>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          {id: 'dashboard', label: 'Quality Dashboard'},
          {id: 'ncr', label: 'NCR & CAPA Management', count: data.ncrs.length},
          {id: 'certs', label: 'Certifications, Audits & SPC', count: data.certifications.length},
        ]}
      />

      {tab === 'dashboard' && (
        <section className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Total Inspections" value={data.kpis.totalInspections.toLocaleString()} subtext="Across 4 manufacturing sites" />
            <KpiCard label="Open NCR Issues" value={data.kpis.openNcrs} subtext={`${data.kpis.openCapas} active CAPA actions`} tone="warn" />
            <KpiCard label="First-Pass Yield" value={`${data.kpis.firstPassYield}%`} subtext={`Defect rate ${data.kpis.defectRate}%`} tone="ok" />
            <KpiCard label="Audit Compliance" value={`${data.kpis.auditCompliance}%`} subtext={`Avg Cpk ${data.kpis.cpkAvg} · R&R ${data.kpis.gageRnR}%`} tone="blue" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">First-Pass Yield & Defect Trend (PPM)</h2>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.defectTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{fontSize: 12}} />
                    <YAxis yAxisId="left" domain={[96, 100]} tick={{fontSize: 12}} />
                    <YAxis yAxisId="right" orientation="right" tick={{fontSize: 12}} />
                    <Tooltip />
                    <Legend wrapperStyle={{fontSize: '12px'}} />
                    <Line yAxisId="left" type="monotone" dataKey="fpy" name="FPY %" stroke="#15803D" strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="defectPpm" name="Defect PPM" stroke="#DC2626" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-5 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">Defect Pareto Analysis</h2>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.pareto} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{fontSize: 12}} />
                    <YAxis type="category" dataKey="reason" width={115} tick={{fontSize: 12}} />
                    <Tooltip />
                    <Bar dataKey="count" name="Incidents" fill="#2563EB" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === 'ncr' && (
        <section className="space-y-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">Non-Conformance Reports (NCR)</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">NCR #</th>
                    <th className="py-3 px-4">Issue</th>
                    <th className="py-3 px-4">Site</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Assignee</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {data.ncrs.map(ncr => (
                    <tr key={ncr.id} className="hover:bg-surface-low/60">
                      <td className="py-3 px-4 font-mono text-xs">{ncr.ncr_number}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{ncr.title}</div>
                        <div className="text-xs text-ink-muted">{ncr.root_cause || ncr.description}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{ncr.site_code}</td>
                      <td className="py-3 px-4"><StatusText status={ncr.severity} /></td>
                      <td className="py-3 px-4 text-ink-secondary">{ncr.assigned_to}</td>
                      <td className="py-3 px-4 font-mono text-xs">{ncr.due_date}</td>
                      <td className="py-3 px-4">
                        <select
                          value={ncr.status}
                          onChange={e => void updateNcrStatus(ncr.id, e.target.value)}
                          className="h-7 px-2 rounded border border-hairline text-xs bg-white"
                        >
                          {['Open', 'In Review', 'Containment', 'Closed'].map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteNcr(ncr.id)}
                          aria-label={`Delete ${ncr.ncr_number}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">CAPA Corrective & Preventive Actions</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">CAPA #</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {data.capas.map(c => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-mono text-xs">{c.capa_number}</td>
                      <td className="py-3 px-4 font-medium">{c.title}</td>
                      <td className="py-3 px-4 text-ink-secondary">{c.action_type}</td>
                      <td className="py-3 px-4 text-ink-secondary">{c.owner}</td>
                      <td className="py-3 px-4 font-mono text-xs">{c.due_date}</td>
                      <td className="py-3 px-4"><StatusText status={c.status} /></td>
                      <td className="py-3 px-4 text-right">
                        {c.status !== 'Verified' && (
                          <button
                            type="button"
                            onClick={() => void verifyCapa(c.id)}
                            className="text-xs font-medium text-brand-600 hover:underline"
                          >
                            Verify
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'certs' && (
        <section className="space-y-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">SPC Control Chart — Torque & Tolerance Stability</h2>
              <span className="text-xs font-mono text-ink-secondary tabular-nums">
                Cp: 1.71 · Cpk: {data.kpis.cpkAvg} · Gage R&R: {data.kpis.gageRnR}%
              </span>
            </div>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.spcData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="sample" tick={{fontSize: 12}} />
                  <YAxis domain={[0.98, 1.02]} tick={{fontSize: 12}} />
                  <Tooltip />
                  <ReferenceLine y={1.015} stroke="#DC2626" strokeDasharray="4 4" label="UCL" />
                  <ReferenceLine y={1.0} stroke="#64748B" label="Mean" />
                  <ReferenceLine y={0.985} stroke="#DC2626" strokeDasharray="4 4" label="LCL" />
                  <Line type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-hairline-soft">
                <h2 className="text-base font-semibold">Certification & Renewal Tracking</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                    <tr>
                      <th className="py-2.5 px-4">Standard</th>
                      <th className="py-2.5 px-4">Site</th>
                      <th className="py-2.5 px-4">Issuer</th>
                      <th className="py-2.5 px-4">Expiry</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {data.certifications.map(cert => (
                      <tr key={cert.id}>
                        <td className="py-3 px-4">
                          <div className="font-medium">{cert.standard}</div>
                          <div className="text-xs text-ink-muted">{cert.cert_number}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">{cert.site_code}</td>
                        <td className="py-3 px-4 text-ink-secondary">{cert.issuer}</td>
                        <td className="py-3 px-4 font-mono text-xs">{cert.expiry_date}</td>
                        <td className="py-3 px-4"><StatusText status={cert.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-5 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-hairline-soft">
                <h2 className="text-base font-semibold">Quality Audits & Findings</h2>
              </div>
              <ul className="divide-y divide-hairline-soft text-sm">
                {data.audits.map(a => (
                  <li key={a.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-primary">{a.title}</span>
                      <StatusText status={a.status} />
                    </div>
                    <div className="text-xs text-ink-muted">
                      {a.audit_code} · {a.site_code} · {a.audit_date} · {a.findings_count} findings
                      {a.score > 0 ? ` · Score ${a.score}%` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* New NCR Modal */}
      <Modal open={ncrModalOpen} title="Create Non-Conformance Report" onClose={() => setNcrModalOpen(false)}>
        <form onSubmit={createNcr} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Issue Title *</label>
            <input required value={ncrForm.title} onChange={e => setNcrForm({...ncrForm, title: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Details</label>
            <textarea rows={3} value={ncrForm.description} onChange={e => setNcrForm({...ncrForm, description: e.target.value})} className="w-full px-3 py-2 rounded-md border border-hairline" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Severity</label>
              <select value={ncrForm.severity} onChange={e => setNcrForm({...ncrForm, severity: e.target.value})} className="w-full h-9 px-2 rounded-md border border-hairline bg-white">
                {['Critical', 'High', 'Medium', 'Low'].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Site</label>
              <select value={ncrForm.site_code} onChange={e => setNcrForm({...ncrForm, site_code: e.target.value})} className="w-full h-9 px-2 rounded-md border border-hairline bg-white">
                {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Assigned To *</label>
              <input required value={ncrForm.assigned_to} onChange={e => setNcrForm({...ncrForm, assigned_to: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date</label>
              <input type="date" value={ncrForm.due_date} onChange={e => setNcrForm({...ncrForm, due_date: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button type="button" onClick={() => setNcrModalOpen(false)} className="px-4 py-2 rounded-md border border-hairline">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium">Create NCR</button>
          </div>
        </form>
      </Modal>

      {/* New CAPA Modal */}
      <Modal open={capaModalOpen} title="Create CAPA Action" onClose={() => setCapaModalOpen(false)}>
        <form onSubmit={createCapa} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Action Title *</label>
            <input required value={capaForm.title} onChange={e => setCapaForm({...capaForm, title: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Action Type</label>
              <select value={capaForm.action_type} onChange={e => setCapaForm({...capaForm, action_type: e.target.value})} className="w-full h-9 px-2 rounded-md border border-hairline bg-white">
                <option value="Corrective">Corrective</option>
                <option value="Preventive">Preventive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date</label>
              <input type="date" value={capaForm.due_date} onChange={e => setCapaForm({...capaForm, due_date: e.target.value})} className="w-full h-9 px-2 rounded-md border border-hairline" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Owner</label>
            <input required value={capaForm.owner} onChange={e => setCapaForm({...capaForm, owner: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button type="button" onClick={() => setCapaModalOpen(false)} className="px-4 py-2 rounded-md border border-hairline">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium">Create CAPA</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
