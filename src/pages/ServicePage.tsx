import {Loader2, Plus, Trash2} from 'lucide-react';
import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {AppShell} from '../components/AppShell';
import {KpiCard, Modal, PageHeader, StatusText, TabBar} from '../components/ui';
import {apiRequest} from '../lib/api';

interface ServiceData {
  kpis: {
    totalRmas: number;
    openRmas: number;
    inWarranty: number;
    lowSpareParts: number;
    avgTurnaroundDays: number;
  };
  rmas: Array<{
    id: number;
    rma_number: string;
    customer: string;
    product_serial: string;
    product_name: string;
    issue_summary: string;
    stage: string;
    warranty_status: string;
    assigned_to: string;
    created_date: string;
    target_close_date: string;
  }>;
  spareParts: Array<{
    id: number;
    part_number: string;
    name: string;
    depot: string;
    on_hand: number;
    min_level: number;
    unit_cost: number;
    status: string;
  }>;
}

const STAGES = ['Intake', 'Diagnostics', 'Repair', 'QA Check', 'Resolved'];

export function ServicePage() {
  const [tab, setTab] = useState<'rmas' | 'warranty'>('rmas');
  const [data, setData] = useState<ServiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer: '',
    product_name: '800V Traction Inverter',
    product_serial: '',
    issue_summary: '',
    warranty_status: 'In Warranty',
    assigned_to: 'Elena Rostova',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<ServiceData>('/api/service/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const createRma = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/service/rmas', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setModalOpen(false);
    setForm({...form, customer: '', product_serial: '', issue_summary: ''});
    await loadData();
  };

  const updateStage = async (id: number, stage: string) => {
    await apiRequest(`/api/service/rmas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({stage}),
    });
    await loadData();
  };

  const deleteRma = async (id: number) => {
    await apiRequest(`/api/service/rmas/${id}`, {method: 'DELETE'});
    await loadData();
  };

  const restockPart = async (id: number, current: number) => {
    await apiRequest(`/api/service/spare-parts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({on_hand: current + 15}),
    });
    await loadData();
  };

  if (loading || !data) {
    return (
      <AppShell title="After-Sales Service">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading service operations…</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="After-Sales Service">
      <PageHeader
        eyebrow="Field Reliability & Depot"
        title="After-Sales Service & RMA Management"
        description="Track customer returns, 5-stage repair cases, warranty adjudication, and regional spare parts stock."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>New RMA Case</span>
          </button>
        }
      />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total RMA Cases" value={data.kpis.totalRmas} subtext={`${data.kpis.openRmas} currently open`} tone="blue" />
        <KpiCard label="In / Extended Warranty" value={data.kpis.inWarranty} subtext="Eligible for factory claim" />
        <KpiCard label="Avg Turnaround" value={`${data.kpis.avgTurnaroundDays}d`} subtext="Intake to depot dispatch" tone="ok" />
        <KpiCard label="Low Spare Parts" value={data.kpis.lowSpareParts} subtext={`${data.spareParts.length} stocked kits`} tone={data.kpis.lowSpareParts > 0 ? 'err' : 'ok'} />
      </section>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          {id: 'rmas', label: 'RMA & Repair Tracking', count: data.rmas.length},
          {id: 'warranty', label: 'Warranty & Spare Parts', count: data.spareParts.length},
        ]}
      />

      {tab === 'rmas' && (
        <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                <tr>
                  <th className="py-3 px-4">RMA / Serial</th>
                  <th className="py-3 px-4">Customer & Product</th>
                  <th className="py-3 px-4">Reported Issue</th>
                  <th className="py-3 px-4">Warranty</th>
                  <th className="py-3 px-4">Repair Stage</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {data.rmas.map(rma => (
                  <tr key={rma.id} className="hover:bg-surface-low/60">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-medium">{rma.rma_number}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{rma.product_serial}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium">{rma.customer}</div>
                      <div className="text-xs text-ink-muted">{rma.product_name}</div>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary max-w-xs">{rma.issue_summary}</td>
                    <td className="py-3 px-4"><StatusText status={rma.warranty_status} /></td>
                    <td className="py-3 px-4">
                      <select
                        value={rma.stage}
                        onChange={e => void updateStage(rma.id, e.target.value)}
                        className="h-8 px-2 rounded border border-hairline text-xs bg-white"
                      >
                        {STAGES.map(st => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => void deleteRma(rma.id)} aria-label={`Delete ${rma.rma_number}`} className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'warranty' && (
        <div className="space-y-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">Regional Depot Spare Parts Inventory</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">Part #</th>
                    <th className="py-3 px-4">Kit Name</th>
                    <th className="py-3 px-4">Depot</th>
                    <th className="py-3 px-4 text-right">On Hand</th>
                    <th className="py-3 px-4 text-right">Min</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {data.spareParts.map(sp => (
                    <tr key={sp.id}>
                      <td className="py-3 px-4 font-mono text-xs">{sp.part_number}</td>
                      <td className="py-3 px-4 font-medium">{sp.name}</td>
                      <td className="py-3 px-4 text-ink-secondary">{sp.depot}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{sp.on_hand}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-muted">{sp.min_level}</td>
                      <td className="py-3 px-4"><StatusText status={sp.status} /></td>
                      <td className="py-3 px-4 text-right">
                        <button type="button" onClick={() => void restockPart(sp.id, sp.on_hand)} className="text-xs font-medium text-brand-600 hover:underline whitespace-nowrap">
                          +15 Restock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-2 text-sm text-ink-secondary">
            <h3 className="text-base font-semibold text-ink-primary">Warranty Adjudication Policy</h3>
            <p>Standard automotive power electronics carry a 36-month return-to-depot warranty linked to serial trace records. Extended agreements cover 60 months with advanced replacement subject to spare parts depot availability.</p>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Open Customer RMA Case" onClose={() => setModalOpen(false)}>
        <form onSubmit={createRma} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Customer *</label>
            <input required value={form.customer} onChange={e => setForm({...form, customer: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Product *</label>
              <input required value={form.product_name} onChange={e => setForm({...form, product_name: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Serial #</label>
              <input value={form.product_serial} onChange={e => setForm({...form, product_serial: e.target.value})} placeholder="Auto if blank" className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reported Issue *</label>
            <textarea required rows={3} value={form.issue_summary} onChange={e => setForm({...form, issue_summary: e.target.value})} className="w-full px-3 py-2 rounded-md border border-hairline" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Warranty</label>
              <select value={form.warranty_status} onChange={e => setForm({...form, warranty_status: e.target.value})} className="w-full h-9 px-2 rounded-md border border-hairline bg-white">
                <option value="In Warranty">In Warranty</option>
                <option value="Extended Warranty">Extended Warranty</option>
                <option value="Out of Warranty">Out of Warranty</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Engineer</label>
              <input value={form.assigned_to} onChange={e => setForm({...form, assigned_to: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-md border border-hairline">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium">Create RMA</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
