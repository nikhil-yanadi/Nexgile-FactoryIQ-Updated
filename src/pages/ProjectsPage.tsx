import {
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {useCallback, useEffect, useState, type FormEvent} from 'react';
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
import {KpiCard, Modal, PageHeader, StatusText, TabBar} from '../components/ui';
import {apiRequest} from '../lib/api';

interface Project {
  id: number;
  code: string;
  name: string;
  customer: string;
  manager: string;
  site_code: string;
  priority: string;
  status: string;
  progress: number;
  planned_progress: number;
  start_date: string;
  target_date: string;
  budget_usd: number;
  description: string;
  prototype_status: string;
}

interface ProjectDetails {
  project: Project;
  milestones: Array<{
    id: number;
    phase: string;
    title: string;
    owner: string;
    due_date: string;
    status: string;
    completion: number;
  }>;
  bom: Array<{
    id: number;
    part_number: string;
    description: string;
    category: string;
    quantity: number;
    unit_cost: number;
    supplier_name: string;
    revision: string;
  }>;
  ecos: Array<{
    id: number;
    eco_number: string;
    title: string;
    reason: string;
    status: string;
    owner: string;
    effective_date: string;
  }>;
  workOrders: Array<{
    id: number;
    wo_number: string;
    line_name: string;
    planned_qty: number;
    completed_qty: number;
    yield_rate: number;
    status: string;
  }>;
  documents: Array<{
    id: number;
    doc_code: string;
    title: string;
    version: string;
    status: string;
  }>;
}

interface WorkOrder {
  id: number;
  wo_number: string;
  project_code?: string;
  line_name: string;
  site_code: string;
  product_name: string;
  planned_qty: number;
  completed_qty: number;
  scrap_qty: number;
  yield_rate: number;
  status: string;
  scheduled_date: string;
}

interface SiteCapacity {
  site: string;
  activeLines: number;
  utilization: number;
  oee: number;
  fpy: number;
}

const EMPTY_PROJECT = {
  code: '',
  name: '',
  customer: '',
  manager: '',
  site_code: 'DE-01',
  priority: 'Medium',
  status: 'Active',
  progress: 0,
  planned_progress: 0,
  target_date: '2027-06-30',
  budget_usd: 500000,
  description: '',
  prototype_status: 'Concept Review',
};

export function ProjectsPage() {
  const [tab, setTab] = useState<'portfolio' | 'details' | 'production'>('portfolio');
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected project details
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [details, setDetails] = useState<ProjectDetails | null>(null);

  // Production
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [capacity, setCapacity] = useState<SiteCapacity[]>([]);

  // Modals
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [ecoTitle, setEcoTitle] = useState('');
  const [ecoReason, setEcoReason] = useState('');
  const [woModalOpen, setWoModalOpen] = useState(false);
  const [woForm, setWoForm] = useState({
    product_name: '',
    line_name: 'Line A2 - Inverter Assembly',
    site_code: 'DE-01',
    planned_qty: 250,
    scheduled_date: '2027-01-12',
  });

  const loadProjects = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (statusFilter !== 'All') qs.set('status', statusFilter);
      if (priorityFilter !== 'All') qs.set('priority', priorityFilter);
      const res = await apiRequest<{projects: Project[]}>(`/api/projects?${qs}`);
      setProjects(res.projects);
      if (!selectedId && res.projects.length > 0) {
        setSelectedId(res.projects[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load projects.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, selectedId]);

  const loadDetails = useCallback(async (id: number) => {
    try {
      const res = await apiRequest<ProjectDetails>(`/api/projects/${id}/details`);
      setDetails(res);
    } catch (err) {
      setDetails(null);
      setError(err instanceof Error ? err.message : 'Unable to load project details.');
    }
  }, []);

  const loadProduction = useCallback(async () => {
    try {
      const res = await apiRequest<{workOrders: WorkOrder[]; capacity: SiteCapacity[]}>(
        '/api/production/work-orders'
      );
      setWorkOrders(res.workOrders);
      setCapacity(res.capacity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load production data.');
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (tab === 'details' && selectedId) {
      void loadDetails(selectedId);
    } else if (tab === 'production') {
      void loadProduction();
    }
  }, [tab, selectedId, loadDetails, loadProduction]);

  const openCreateProject = () => {
    setEditingId(null);
    setForm(EMPTY_PROJECT);
    setProjectModalOpen(true);
  };

  const openEditProject = (p: Project) => {
    setEditingId(p.id);
    setForm({
      code: p.code,
      name: p.name,
      customer: p.customer,
      manager: p.manager,
      site_code: p.site_code,
      priority: p.priority,
      status: p.status,
      progress: p.progress,
      planned_progress: p.planned_progress,
      target_date: p.target_date,
      budget_usd: p.budget_usd,
      description: p.description,
      prototype_status: p.prototype_status,
    });
    setProjectModalOpen(true);
  };

  const saveProject = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await apiRequest(`/api/projects/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/api/projects', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setProjectModalOpen(false);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (id: number) => {
    if (deletingId !== null) return;
    setDeletingId(id);
    setError(null);
    try {
      await apiRequest(`/api/projects/${id}`, {method: 'DELETE'});
      if (selectedId === id) {
        setSelectedId(null);
        setDetails(null);
      }
      await loadProjects();
    } catch (err) {
      const status = (err as {status?: number})?.status;
      if (status === 404) {
        if (selectedId === id) {
          setSelectedId(null);
          setDetails(null);
        }
        await loadProjects();
      } else {
        setError(err instanceof Error ? err.message : 'Unable to delete project.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleCompleteMilestone = async (milestoneId: number) => {
    setError(null);
    try {
      await apiRequest(`/api/milestones/${milestoneId}`, {
        method: 'PATCH',
        body: JSON.stringify({status: 'Completed', completion: 100}),
      });
      if (selectedId) await loadDetails(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update milestone.');
    }
  };

  const handleAddEco = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId || !ecoTitle.trim() || !ecoReason.trim()) return;
    setError(null);
    try {
      await apiRequest(`/api/projects/${selectedId}/ecos`, {
        method: 'POST',
        body: JSON.stringify({title: ecoTitle, reason: ecoReason}),
      });
      setEcoTitle('');
      setEcoReason('');
      await loadDetails(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add ECO.');
    }
  };

  const handleApproveEco = async (ecoId: number) => {
    setError(null);
    try {
      await apiRequest(`/api/ecos/${ecoId}`, {
        method: 'PATCH',
        body: JSON.stringify({status: 'Approved'}),
      });
      if (selectedId) await loadDetails(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve ECO.');
    }
  };

  const handleCreateWo = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/production/work-orders', {
        method: 'POST',
        body: JSON.stringify({...woForm, project_id: selectedId}),
      });
      setWoModalOpen(false);
      await loadProduction();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create work order.');
    }
  };

  const handleAdvanceWo = async (wo: WorkOrder) => {
    const nextStatus =
      wo.status === 'Scheduled'
        ? 'In Progress'
        : wo.status === 'In Progress'
          ? 'Completed'
          : 'Completed';
    const nextCompleted =
      nextStatus === 'Completed'
        ? wo.planned_qty
        : Math.min(wo.planned_qty, Math.round(wo.planned_qty * 0.6));
    setError(null);
    try {
      await apiRequest(`/api/production/work-orders/${wo.id}`, {
        method: 'PATCH',
        body: JSON.stringify({status: nextStatus, completed_qty: nextCompleted}),
      });
      await loadProduction();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update work order.');
    }
  };

  return (
    <AppShell title="Projects & Production">
      <PageHeader
        eyebrow="Engineering & Shop Floor"
        title="Projects & Production Management"
        description="Manage manufacturing programs, milestones, BOMs, ECOs, work orders, and multi-site capacity."
        actions={
          tab === 'production' ? (
            <button
              type="button"
              onClick={() => setWoModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>New Work Order</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          )
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          {id: 'portfolio', label: 'Project Portfolio', count: projects.length},
          {id: 'details', label: 'Project Details & ECO'},
          {id: 'production', label: 'Production Operations'},
        ]}
      />

      {error && (
        <div className="p-3 rounded-md bg-status-err-bg text-status-err text-sm">
          {error}
        </div>
      )}

      {tab === 'portfolio' && (
        <section className="space-y-4">
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search project code, name, customer, or manager..."
                className="w-full h-9 pl-9 pr-3 rounded-md border border-hairline text-sm bg-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-hairline text-sm bg-white"
            >
              {['All', 'Active', 'At Risk', 'Delayed', 'Completed'].map(s => (
                <option key={s} value={s}>
                  Status: {s}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={e => setPriorityFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-hairline text-sm bg-white"
            >
              {['All', 'Critical', 'High', 'Medium', 'Low'].map(p => (
                <option key={p} value={p}>
                  Priority: {p}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            {loading ? (
              <div className="p-12 flex items-center justify-center gap-2 text-sm text-ink-secondary">
                <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                <span>Loading projects…</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                    <tr>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Manager</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Progress</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {projects.map(p => (
                      <tr key={p.id} className="hover:bg-surface-low/60">
                        <td className="py-3 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap">
                          {p.code}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(p.id);
                              setTab('details');
                            }}
                            className="font-medium text-brand-600 hover:underline text-left"
                          >
                            {p.name}
                          </button>
                          <div className="text-xs text-ink-muted">
                            {p.site_code} · Target {p.target_date}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">{p.customer}</td>
                        <td className="py-3 px-4 text-ink-secondary">{p.manager}</td>
                        <td className="py-3 px-4">
                          <StatusText status={p.priority} />
                        </td>
                        <td className="py-3 px-4">
                          <StatusText status={p.status} />
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                          {p.progress}%
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditProject(p)}
                            aria-label={`Edit ${p.name}`}
                            className="p-1.5 rounded text-ink-secondary hover:bg-slate-200/70 hover:text-ink-primary mr-1"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === p.id}
                            onClick={() => void deleteProject(p.id)}
                            aria-label={`Delete ${p.name}`}
                            className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err disabled:opacity-40"
                          >
                            {deletingId === p.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {projects.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-sm text-ink-muted">
                          No projects match the current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'details' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="selectProject" className="text-sm font-medium text-ink-secondary">
              Select program:
            </label>
            <select
              id="selectProject"
              value={selectedId ?? ''}
              onChange={e => setSelectedId(Number(e.target.value))}
              className="h-9 px-3 rounded-md border border-hairline bg-white text-sm font-medium"
            >
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          {details ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard label="Completion" value={`${details.project.progress}%`} subtext={`Planned: ${details.project.planned_progress}%`} tone="blue" />
                <KpiCard label="Prototype Status" value={details.project.prototype_status} subtext={`Site ${details.project.site_code}`} />
                <KpiCard label="Program Budget" value={`$${(details.project.budget_usd / 1000).toFixed(0)}k`} subtext={`Target ${details.project.target_date}`} />
                <KpiCard label="Open ECOs" value={details.ecos.filter(e => e.status !== 'Approved').length} subtext={`${details.bom.length} BOM components`} />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Milestones */}
                <div className="xl:col-span-7 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
                    <h2 className="text-base font-semibold">Milestones & Phase Planning</h2>
                    <span className="text-xs text-ink-muted">{details.project.code}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-surface-low border-b border-hairline-soft text-xs text-ink-secondary">
                        <tr>
                          <th className="py-2.5 px-4">Phase</th>
                          <th className="py-2.5 px-4">Milestone</th>
                          <th className="py-2.5 px-4">Due</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline-soft">
                        {details.milestones.map(m => (
                          <tr key={m.id}>
                            <td className="py-3 px-4 font-mono text-xs text-ink-muted">{m.phase}</td>
                            <td className="py-3 px-4 font-medium">{m.title}</td>
                            <td className="py-3 px-4 font-mono text-xs text-ink-secondary">{m.due_date}</td>
                            <td className="py-3 px-4"><StatusText status={m.status} /></td>
                            <td className="py-3 px-4 text-right">
                              {m.status !== 'Completed' && (
                                <button
                                  type="button"
                                  onClick={() => void handleCompleteMilestone(m.id)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Mark Done</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ECO Tracking */}
                <div className="xl:col-span-5 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
                  <h2 className="text-base font-semibold">ECO Tracking</h2>
                  <form onSubmit={handleAddEco} className="space-y-2.5 pb-3 border-b border-hairline-soft">
                    <input
                      type="text"
                      required
                      value={ecoTitle}
                      onChange={e => setEcoTitle(e.target.value)}
                      placeholder="New ECO title..."
                      className="w-full h-9 px-3 rounded-md border border-hairline text-sm"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={ecoReason}
                        onChange={e => setEcoReason(e.target.value)}
                        placeholder="Engineering change reason"
                        className="flex-1 h-9 px-3 rounded-md border border-hairline text-sm"
                      />
                      <button
                        type="submit"
                        className="px-3 h-9 rounded-md bg-brand-600 text-white text-xs font-medium shrink-0"
                      >
                        Add ECO
                      </button>
                    </div>
                  </form>
                  <ul className="divide-y divide-hairline-soft text-sm">
                    {details.ecos.map(eco => (
                      <li key={eco.id} className="py-2.5 flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs text-ink-muted">{eco.eco_number}</div>
                          <div className="font-medium text-ink-primary">{eco.title}</div>
                          <div className="text-xs text-ink-secondary">{eco.reason}</div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <div><StatusText status={eco.status} /></div>
                          {eco.status !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => void handleApproveEco(eco.id)}
                              className="text-xs text-brand-600 hover:underline"
                            >
                              Approve
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* BOM & Drawings */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-hairline-soft">
                    <h2 className="text-base font-semibold">Bill of Materials (BOM)</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-surface-low border-b border-hairline-soft text-xs text-ink-secondary">
                        <tr>
                          <th className="py-2.5 px-4">Part #</th>
                          <th className="py-2.5 px-4">Description</th>
                          <th className="py-2.5 px-4">Supplier</th>
                          <th className="py-2.5 px-4 text-right">Qty</th>
                          <th className="py-2.5 px-4 text-right">Unit Cost</th>
                          <th className="py-2.5 px-4">Rev</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline-soft">
                        {details.bom.map(b => (
                          <tr key={b.id}>
                            <td className="py-2.5 px-4 font-mono text-xs">{b.part_number}</td>
                            <td className="py-2.5 px-4 font-medium">{b.description}</td>
                            <td className="py-2.5 px-4 text-ink-secondary">{b.supplier_name}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{b.quantity}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">${b.unit_cost.toFixed(2)}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-ink-muted">{b.revision}</td>
                          </tr>
                        ))}
                        {details.bom.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-xs text-ink-muted">
                              No BOM entries logged for this program yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-4 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-3">
                  <h2 className="text-base font-semibold">Drawings & Specs</h2>
                  <ul className="divide-y divide-hairline-soft text-sm">
                    {details.documents.map(doc => (
                      <li key={doc.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs text-ink-muted">{doc.doc_code} · {doc.version}</div>
                          <div className="font-medium truncate">{doc.title}</div>
                        </div>
                        <StatusText status={doc.status} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-ink-muted">Loading project details…</div>
          )}
        </section>
      )}

      {tab === 'production' && (
        <section className="space-y-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
            <h2 className="text-base font-semibold">Multi-Site Capacity, OEE & In-Line FPY</h2>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={capacity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="site" tick={{fontSize: 12, fill: '#475569'}} />
                  <YAxis domain={[0, 100]} tick={{fontSize: 12, fill: '#475569'}} />
                  <Tooltip />
                  <Legend wrapperStyle={{fontSize: '12px'}} />
                  <Bar dataKey="utilization" name="Capacity Util %" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="oee" name="OEE %" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="fpy" name="First-Pass Yield %" fill="#15803D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">Work Orders & Line Execution</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">WO #</th>
                    <th className="py-3 px-4">Line / Site</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4 text-right">Completed</th>
                    <th className="py-3 px-4 text-right">FPY %</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {workOrders.map(wo => (
                    <tr key={wo.id} className="hover:bg-surface-low/60">
                      <td className="py-3 px-4 font-mono text-xs">{wo.wo_number}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{wo.line_name}</div>
                        <div className="text-xs text-ink-muted">{wo.site_code}</div>
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">{wo.product_name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {wo.completed_qty} / {wo.planned_qty}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{wo.yield_rate}%</td>
                      <td className="py-3 px-4"><StatusText status={wo.status} /></td>
                      <td className="py-3 px-4 text-right">
                        {wo.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => void handleAdvanceWo(wo)}
                            className="text-xs font-medium text-brand-600 hover:underline"
                          >
                            {wo.status === 'Scheduled' ? 'Start' : 'Complete'}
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

      {/* Create/Edit Project Modal */}
      <Modal
        open={projectModalOpen}
        title={editingId ? 'Edit Project' : 'Create New Project'}
        onClose={() => setProjectModalOpen(false)}
      >
        <form onSubmit={saveProject} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Project Code</label>
              <input
                type="text"
                disabled={Boolean(editingId)}
                value={form.code}
                onChange={e => setForm({...form, code: e.target.value})}
                placeholder="Auto if empty"
                className="w-full h-9 px-3 rounded-md border border-hairline disabled:bg-surface-low"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Site</label>
              <select
                value={form.site_code}
                onChange={e => setForm({...form, site_code: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline bg-white"
              >
                {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Project Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={e => setForm({...form, name: e.target.value})}
              className="w-full h-9 px-3 rounded-md border border-hairline"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Customer *</label>
              <input
                type="text"
                required
                value={form.customer}
                onChange={e => setForm({...form, customer: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Program Manager *</label>
              <input
                type="text"
                required
                value={form.manager}
                onChange={e => setForm({...form, manager: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={e => setForm({...form, priority: e.target.value})}
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['Critical', 'High', 'Medium', 'Low'].map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={form.status}
                onChange={e => setForm({...form, status: e.target.value})}
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['Active', 'At Risk', 'Delayed', 'Completed'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Progress %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={e => setForm({...form, progress: Number(e.target.value)})}
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Target Date</label>
              <input
                type="date"
                value={form.target_date}
                onChange={e => setForm({...form, target_date: e.target.value})}
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Budget (USD)</label>
              <input
                type="number"
                min={0}
                value={form.budget_usd}
                onChange={e => setForm({...form, budget_usd: Number(e.target.value)})}
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button
              type="button"
              onClick={() => setProjectModalOpen(false)}
              className="px-4 py-2 rounded-md border border-hairline text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium"
            >
              {saving ? 'Saving…' : 'Save Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Work Order Modal */}
      <Modal
        open={woModalOpen}
        title="Schedule Production Work Order"
        onClose={() => setWoModalOpen(false)}
      >
        <form onSubmit={handleCreateWo} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={woForm.product_name}
              onChange={e => setWoForm({...woForm, product_name: e.target.value})}
              className="w-full h-9 px-3 rounded-md border border-hairline"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Production Line *</label>
              <input
                type="text"
                required
                value={woForm.line_name}
                onChange={e => setWoForm({...woForm, line_name: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Site</label>
              <select
                value={woForm.site_code}
                onChange={e => setWoForm({...woForm, site_code: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline bg-white"
              >
                {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Planned Qty</label>
              <input
                type="number"
                min={1}
                value={woForm.planned_qty}
                onChange={e => setWoForm({...woForm, planned_qty: Number(e.target.value)})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Scheduled Date</label>
              <input
                type="date"
                value={woForm.scheduled_date}
                onChange={e => setWoForm({...woForm, scheduled_date: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button type="button" onClick={() => setWoModalOpen(false)} className="px-4 py-2 rounded-md border border-hairline text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium">
              Create Work Order
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
