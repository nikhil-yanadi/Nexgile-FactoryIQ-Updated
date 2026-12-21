import {
  AlertTriangle,
  Loader2,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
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
import {
  ConfirmModal,
  KpiCard,
  Modal,
  NoticeBanner,
  PageHeader,
  StatusText,
  TabBar,
} from '../components/ui';
import {apiRequest} from '../lib/api';

interface Supplier {
  id: number;
  code: string;
  name: string;
  category: string;
  country: string;
  contact_name: string;
  contact_email: string;
  otif_rate: number;
  quality_score: number;
  lead_time_days: number;
  status: string;
}

interface PurchaseOrder {
  id: number;
  po_number: string;
  supplier_name: string;
  item_summary: string;
  site_code: string;
  total_usd: number;
  order_date: string;
  expected_date: string;
  status: string;
}

interface InventoryItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  warehouse: string;
  site_code: string;
  on_hand: number;
  safety_stock: number;
  allocated: number;
  unit_cost: number;
  lifecycle_status: string;
  alternate_sku: string;
  reorder_lead_days: number;
  mrp_demand: number;
}

interface Shipment {
  id: number;
  tracking_code: string;
  po_number: string;
  carrier: string;
  origin: string;
  destination: string;
  eta_date: string;
  status: string;
  delay_reason: string;
}

interface SupplyData {
  kpis: {
    totalSuppliers: number;
    activePos: number;
    totalPoValue: number;
    totalInventoryItems: number;
    inventoryValue: number;
    lowStockItems: number;
    nrndEolCount: number;
    totalMrpDemand: number;
    totalAvailable: number;
    delayedShipments: number;
    avgOtif: number;
  };
  poByStatus: Array<{status: string; count: number; value: number}>;
  inventoryBySite: Array<{site: string; value: number}>;
  mrpChart: Array<{
    sku: string;
    available: number;
    demand: number;
    safety: number;
  }>;
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  inventory: InventoryItem[];
  shipments: Shipment[];
}

const EMPTY_SUPPLIER = {
  name: '',
  category: 'Semiconductors',
  country: 'Germany',
  contact_name: '',
  contact_email: '',
  otif_rate: 95,
  quality_score: 96,
  lead_time_days: 14,
  status: 'Approved',
};

const EMPTY_PO = {
  supplier_name: '',
  item_summary: '',
  site_code: 'DE-01',
  total_usd: 25000,
  expected_date: '2027-01-25',
  status: 'Issued',
};

const EMPTY_INVENTORY = {
  sku: '',
  name: '',
  category: 'Semiconductor',
  warehouse: 'WH-DE-A',
  site_code: 'DE-01',
  on_hand: 200,
  safety_stock: 100,
  allocated: 0,
  unit_cost: 25,
  lifecycle_status: 'Active',
  alternate_sku: '',
  reorder_lead_days: 14,
  mrp_demand: 300,
};

const EMPTY_SHIPMENT = {
  tracking_code: '',
  po_number: '',
  carrier: 'DHL Global Air',
  origin: 'Dresden, DE',
  destination: 'Stuttgart, DE (DE-01)',
  eta_date: '2027-01-18',
  status: 'In Transit',
  delay_reason: '',
};

type ConfirmTarget =
  | {kind: 'supplier'; id: number; label: string}
  | {kind: 'po'; id: number; label: string}
  | {kind: 'inventory'; id: number; label: string}
  | {kind: 'shipment'; id: number; label: string};

export function SupplyChainPage() {
  const [tab, setTab] = useState<'overview' | 'suppliers' | 'inventory'>(
    'overview'
  );
  const [data, setData] = useState<SupplyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // Filters
  const [supSearch, setSupSearch] = useState('');
  const [supStatus, setSupStatus] = useState('All');
  const [supCategory, setSupCategory] = useState('All');
  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('All');
  const [invSearch, setInvSearch] = useState('');
  const [invSite, setInvSite] = useState('All');
  const [invLifecycle, setInvLifecycle] = useState('All');
  const [shortageOnly, setShortageOnly] = useState(false);

  // Modals
  const [supModal, setSupModal] = useState(false);
  const [editingSupId, setEditingSupId] = useState<number | null>(null);
  const [supForm, setSupForm] = useState(EMPTY_SUPPLIER);

  const [poModal, setPoModal] = useState(false);
  const [editingPoId, setEditingPoId] = useState<number | null>(null);
  const [poForm, setPoForm] = useState(EMPTY_PO);

  const [invModal, setInvModal] = useState(false);
  const [editingInvId, setEditingInvId] = useState<number | null>(null);
  const [invForm, setInvForm] = useState(EMPTY_INVENTORY);

  const [restockTarget, setRestockTarget] = useState<InventoryItem | null>(null);
  const [restockQty, setRestockQty] = useState(250);

  const [shipModal, setShipModal] = useState(false);
  const [editingShipId, setEditingShipId] = useState<number | null>(null);
  const [shipForm, setShipForm] = useState(EMPTY_SHIPMENT);

  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<SupplyData>('/api/supply/overview');
      setData(res);
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load supply chain data.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const supplierCategories = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.suppliers.map(s => s.category))).sort();
  }, [data]);

  const filteredSuppliers = useMemo(() => {
    if (!data) return [];
    const q = supSearch.toLowerCase();
    return data.suppliers.filter(s => {
      if (supStatus !== 'All' && s.status !== supStatus) return false;
      if (supCategory !== 'All' && s.category !== supCategory) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.code.toLowerCase().includes(q) &&
        !s.country.toLowerCase().includes(q) &&
        !s.contact_name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, supSearch, supStatus, supCategory]);

  const filteredPos = useMemo(() => {
    if (!data) return [];
    const q = poSearch.toLowerCase();
    return data.purchaseOrders.filter(po => {
      if (poStatusFilter !== 'All' && po.status !== poStatusFilter) return false;
      if (
        q &&
        !po.po_number.toLowerCase().includes(q) &&
        !po.supplier_name.toLowerCase().includes(q) &&
        !po.item_summary.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, poSearch, poStatusFilter]);

  const filteredInventory = useMemo(() => {
    if (!data) return [];
    const q = invSearch.toLowerCase();
    return data.inventory.filter(item => {
      if (invSite !== 'All' && item.site_code !== invSite) return false;
      if (invLifecycle !== 'All' && item.lifecycle_status !== invLifecycle)
        return false;
      if (shortageOnly && item.on_hand >= item.safety_stock) return false;
      if (
        q &&
        !item.sku.toLowerCase().includes(q) &&
        !item.name.toLowerCase().includes(q) &&
        !item.warehouse.toLowerCase().includes(q) &&
        !item.alternate_sku.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, invSearch, invSite, invLifecycle, shortageOnly]);

  const openCreateSupplier = () => {
    setEditingSupId(null);
    setSupForm(EMPTY_SUPPLIER);
    setSupModal(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupId(s.id);
    setSupForm({
      name: s.name,
      category: s.category,
      country: s.country,
      contact_name: s.contact_name,
      contact_email: s.contact_email,
      otif_rate: s.otif_rate,
      quality_score: s.quality_score,
      lead_time_days: s.lead_time_days,
      status: s.status,
    });
    setSupModal(true);
  };

  const saveSupplier = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editingSupId) {
        await apiRequest(`/api/supply/suppliers/${editingSupId}`, {
          method: 'PUT',
          body: JSON.stringify(supForm),
        });
        setNotice({tone: 'success', message: 'Supplier updated.'});
      } else {
        await apiRequest('/api/supply/suppliers', {
          method: 'POST',
          body: JSON.stringify(supForm),
        });
        setNotice({tone: 'success', message: 'Supplier added to directory.'});
      }
      setSupModal(false);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to save supplier.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openCreatePo = () => {
    setEditingPoId(null);
    setPoForm({
      ...EMPTY_PO,
      supplier_name: data?.suppliers[0]?.name || '',
    });
    setPoModal(true);
  };

  const openEditPo = (po: PurchaseOrder) => {
    setEditingPoId(po.id);
    setPoForm({
      supplier_name: po.supplier_name,
      item_summary: po.item_summary,
      site_code: po.site_code,
      total_usd: po.total_usd,
      expected_date: po.expected_date,
      status: po.status,
    });
    setPoModal(true);
  };

  const savePo = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editingPoId) {
        await apiRequest(`/api/supply/purchase-orders/${editingPoId}`, {
          method: 'PUT',
          body: JSON.stringify(poForm),
        });
        setNotice({tone: 'success', message: 'Purchase order updated.'});
      } else {
        await apiRequest('/api/supply/purchase-orders', {
          method: 'POST',
          body: JSON.stringify(poForm),
        });
        setNotice({tone: 'success', message: 'Purchase order created.'});
      }
      setPoModal(false);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to save purchase order.',
      });
    } finally {
      setSaving(false);
    }
  };

  const updatePoStatus = async (id: number, status: string) => {
    setNotice(null);
    try {
      await apiRequest(`/api/supply/purchase-orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      setNotice({tone: 'success', message: `PO status changed to ${status}.`});
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to update PO status.',
      });
    }
  };

  const openCreateInventory = () => {
    setEditingInvId(null);
    setInvForm(EMPTY_INVENTORY);
    setInvModal(true);
  };

  const openEditInventory = (item: InventoryItem) => {
    setEditingInvId(item.id);
    setInvForm({
      sku: item.sku,
      name: item.name,
      category: item.category,
      warehouse: item.warehouse,
      site_code: item.site_code,
      on_hand: item.on_hand,
      safety_stock: item.safety_stock,
      allocated: item.allocated,
      unit_cost: item.unit_cost,
      lifecycle_status: item.lifecycle_status,
      alternate_sku: item.alternate_sku,
      reorder_lead_days: item.reorder_lead_days,
      mrp_demand: item.mrp_demand,
    });
    setInvModal(true);
  };

  const saveInventory = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editingInvId) {
        await apiRequest(`/api/supply/inventory/${editingInvId}`, {
          method: 'PUT',
          body: JSON.stringify(invForm),
        });
        setNotice({tone: 'success', message: 'Inventory SKU updated.'});
      } else {
        await apiRequest('/api/supply/inventory', {
          method: 'POST',
          body: JSON.stringify(invForm),
        });
        setNotice({tone: 'success', message: 'Inventory SKU added.'});
      }
      setInvModal(false);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to save SKU.',
      });
    } finally {
      setSaving(false);
    }
  };

  const submitRestock = async (e: FormEvent) => {
    e.preventDefault();
    if (!restockTarget || restockQty <= 0) return;
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest(`/api/supply/inventory/${restockTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({on_hand: restockTarget.on_hand + restockQty}),
      });
      setNotice({
        tone: 'success',
        message: `Restocked ${restockTarget.sku} by +${restockQty} units.`,
      });
      setRestockTarget(null);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to restock SKU.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openCreateShipment = () => {
    setEditingShipId(null);
    setShipForm({
      ...EMPTY_SHIPMENT,
      po_number: data?.purchaseOrders[0]?.po_number || '',
    });
    setShipModal(true);
  };

  const openEditShipment = (sh: Shipment) => {
    setEditingShipId(sh.id);
    setShipForm({
      tracking_code: sh.tracking_code,
      po_number: sh.po_number,
      carrier: sh.carrier,
      origin: sh.origin,
      destination: sh.destination,
      eta_date: sh.eta_date,
      status: sh.status,
      delay_reason: sh.delay_reason,
    });
    setShipModal(true);
  };

  const saveShipment = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editingShipId) {
        await apiRequest(`/api/supply/shipments/${editingShipId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            carrier: shipForm.carrier,
            status: shipForm.status,
            eta_date: shipForm.eta_date,
            delay_reason: shipForm.delay_reason,
          }),
        });
        setNotice({tone: 'success', message: 'Shipment updated.'});
      } else {
        await apiRequest('/api/supply/shipments', {
          method: 'POST',
          body: JSON.stringify(shipForm),
        });
        setNotice({tone: 'success', message: 'Shipment created.'});
      }
      setShipModal(false);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to save shipment.',
      });
    } finally {
      setSaving(false);
    }
  };

  const markShipmentDelivered = async (id: number) => {
    setNotice(null);
    try {
      await apiRequest(`/api/supply/shipments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({status: 'Delivered', delay_reason: ''}),
      });
      setNotice({tone: 'success', message: 'Shipment marked as Delivered.'});
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to update shipment.',
      });
    }
  };

  const executeConfirmDelete = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    setNotice(null);
    try {
      const pathMap = {
        supplier: `/api/supply/suppliers/${confirmTarget.id}`,
        po: `/api/supply/purchase-orders/${confirmTarget.id}`,
        inventory: `/api/supply/inventory/${confirmTarget.id}`,
        shipment: `/api/supply/shipments/${confirmTarget.id}`,
      };
      await apiRequest(pathMap[confirmTarget.kind], {method: 'DELETE'});
      setNotice({
        tone: 'success',
        message: `Removed ${confirmTarget.label}.`,
      });
      setConfirmTarget(null);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Delete failed.',
      });
      setConfirmTarget(null);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !data) {
    return (
      <AppShell title="Supply Chain & Materials">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading supply chain data…</span>
        </div>
      </AppShell>
    );
  }

  const shortageItems = data.inventory.filter(
    i => i.on_hand < i.safety_stock || i.lifecycle_status !== 'Active'
  );

  return (
    <AppShell title="Supply Chain & Materials">
      <PageHeader
        eyebrow="Procurement & Logistics"
        title="Supply Chain, Inventory & MRP"
        description="Manage Tier-1 suppliers, purchase orders, stock shortages, MRP demand, NRND/EOL lifecycles, and inbound shipment tracking."
        actions={
          <>
            <button
              type="button"
              onClick={openCreateSupplier}
              className="px-3.5 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium"
            >
              Add Supplier
            </button>
            <button
              type="button"
              onClick={openCreateInventory}
              className="px-3.5 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium"
            >
              Add SKU
            </button>
            <button
              type="button"
              onClick={openCreatePo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>New Purchase Order</span>
            </button>
          </>
        }
      />

      {notice && (
        <NoticeBanner
          tone={notice.tone}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      )}

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          {id: 'overview', label: 'Supply Chain Overview'},
          {
            id: 'suppliers',
            label: 'Suppliers & Purchase Orders',
            count: data.suppliers.length,
          },
          {
            id: 'inventory',
            label: 'Inventory & Logistics',
            count: data.inventory.length,
          },
        ]}
      />

      {tab === 'overview' && (
        <section className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Total Inventory Value"
              value={`$${(data.kpis.inventoryValue / 1000).toFixed(1)}k`}
              subtext={`${data.kpis.totalInventoryItems} SKUs · ${data.kpis.lowStockItems} low-stock`}
              tone={data.kpis.lowStockItems > 0 ? 'warn' : 'ok'}
            />
            <KpiCard
              label="Active Purchase Orders"
              value={data.kpis.activePos}
              subtext={`$${(data.kpis.totalPoValue / 1000).toFixed(1)}k open commitment`}
              tone="blue"
            />
            <KpiCard
              label="Supplier Avg OTIF"
              value={`${data.kpis.avgOtif}%`}
              subtext={`${data.kpis.totalSuppliers} active suppliers`}
              tone={data.kpis.avgOtif >= 93 ? 'ok' : 'warn'}
            />
            <KpiCard
              label="Delayed Shipments"
              value={data.kpis.delayedShipments}
              subtext={`${data.kpis.nrndEolCount} NRND/EOL risk SKUs`}
              tone={data.kpis.delayedShipments > 0 ? 'err' : 'ok'}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">
                Supplier OTIF & Quality Score (%)
              </h2>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.suppliers}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{fontSize: 11}} />
                    <YAxis domain={[70, 100]} tick={{fontSize: 12}} />
                    <Tooltip />
                    <Legend wrapperStyle={{fontSize: '12px'}} />
                    <Bar
                      dataKey="otif_rate"
                      name="OTIF %"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="quality_score"
                      name="Quality %"
                      fill="#15803D"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">
                MRP Demand vs Available Stock
              </h2>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.mrpChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="sku" tick={{fontSize: 10}} />
                    <YAxis tick={{fontSize: 12}} />
                    <Tooltip />
                    <Legend wrapperStyle={{fontSize: '12px'}} />
                    <Bar
                      dataKey="available"
                      name="Available"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="demand"
                      name="MRP Demand"
                      fill="#D97706"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="safety"
                      name="Safety Stock"
                      fill="#64748B"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-status-warn" />
                  <span>Material Shortage & Lifecycle Alerts</span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShortageOnly(false);
                    setTab('inventory');
                  }}
                  className="text-xs font-medium text-brand-600 hover:underline"
                >
                  Manage Inventory
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                    <tr>
                      <th className="py-2.5 px-4">SKU</th>
                      <th className="py-2.5 px-4 text-right">On Hand / Safety</th>
                      <th className="py-2.5 px-4">Lifecycle</th>
                      <th className="py-2.5 px-4">Alternate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {shortageItems.map(i => (
                      <tr key={i.id}>
                        <td className="py-2.5 px-4">
                          <div className="font-medium">{i.name}</div>
                          <div className="font-mono text-xs text-ink-muted">
                            {i.sku}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          <span
                            className={
                              i.on_hand < i.safety_stock
                                ? 'text-status-err font-semibold'
                                : ''
                            }
                          >
                            {i.on_hand}
                          </span>{' '}
                          / {i.safety_stock}
                        </td>
                        <td className="py-2.5 px-4">
                          <StatusText status={i.lifecycle_status} />
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-ink-muted">
                          {i.alternate_sku || '—'}
                        </td>
                      </tr>
                    ))}
                    {shortageItems.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 text-center text-xs text-ink-muted"
                        >
                          All SKUs are above safety stock with active lifecycle.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Truck className="w-4 h-4 text-brand-600" />
                  <span>Inbound Shipment Summary</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('inventory')}
                  className="text-xs font-medium text-brand-600 hover:underline"
                >
                  Track Shipments
                </button>
              </div>
              <ul className="divide-y divide-hairline-soft text-sm">
                {data.shipments.map(sh => (
                  <li
                    key={sh.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {sh.tracking_code} · {sh.carrier}
                      </div>
                      <div className="text-xs text-ink-muted truncate">
                        {sh.origin} → {sh.destination}
                      </div>
                      {sh.delay_reason && (
                        <div className="text-xs text-status-err mt-0.5">
                          {sh.delay_reason}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <StatusText status={sh.status} />
                      <div className="font-mono text-xs text-ink-muted">
                        ETA {sh.eta_date}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {tab === 'suppliers' && (
        <section className="space-y-5">
          {/* Suppliers */}
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Suppliers Directory</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={supSearch}
                    onChange={e => setSupSearch(e.target.value)}
                    placeholder="Search suppliers…"
                    className="h-8 pl-8 pr-3 rounded-md border border-hairline text-xs"
                  />
                </div>
                <select
                  value={supCategory}
                  onChange={e => setSupCategory(e.target.value)}
                  className="h-8 px-2.5 rounded-md border border-hairline text-xs bg-white"
                >
                  <option value="All">All Categories</option>
                  {supplierCategories.map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={supStatus}
                  onChange={e => setSupStatus(e.target.value)}
                  className="h-8 px-2.5 rounded-md border border-hairline text-xs bg-white"
                >
                  <option value="All">All Status</option>
                  {['Preferred', 'Approved', 'Watchlist'].map(st => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Country</th>
                    <th className="py-3 px-4 text-right">OTIF %</th>
                    <th className="py-3 px-4 text-right">Quality %</th>
                    <th className="py-3 px-4 text-right">Lead Time</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {filteredSuppliers.map(s => (
                    <tr key={s.id} className="hover:bg-surface-low/40">
                      <td className="py-3 px-4">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-ink-muted">
                          {s.code} · {s.contact_name || '—'}{' '}
                          {s.contact_email && `(${s.contact_email})`}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">
                        {s.category}
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">
                        {s.country}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {s.otif_rate}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {s.quality_score}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {s.lead_time_days}d
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={s.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditSupplier(s)}
                          aria-label={`Edit ${s.name}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-surface-low hover:text-brand-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({
                              kind: 'supplier',
                              id: s.id,
                              label: s.name,
                            })
                          }
                          aria-label={`Delete ${s.name}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredSuppliers.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-sm text-ink-muted"
                      >
                        No suppliers match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Purchase Orders */}
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Purchase Orders</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={poSearch}
                    onChange={e => setPoSearch(e.target.value)}
                    placeholder="Search PO # or supplier…"
                    className="h-8 pl-8 pr-3 rounded-md border border-hairline text-xs"
                  />
                </div>
                <select
                  value={poStatusFilter}
                  onChange={e => setPoStatusFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-md border border-hairline text-xs bg-white"
                >
                  <option value="All">All Status</option>
                  {['Issued', 'In Transit', 'Delayed', 'Received'].map(st => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">PO #</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Summary</th>
                    <th className="py-3 px-4">Site</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4">Expected</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {filteredPos.map(po => (
                    <tr key={po.id} className="hover:bg-surface-low/40">
                      <td className="py-3 px-4 font-mono text-xs">
                        {po.po_number}
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {po.supplier_name}
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">
                        {po.item_summary}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted">
                        {po.site_code}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ${po.total_usd.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {po.expected_date}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={po.status}
                          onChange={e =>
                            void updatePoStatus(po.id, e.target.value)
                          }
                          className="h-7 px-2 rounded border border-hairline text-xs bg-white"
                        >
                          {['Issued', 'In Transit', 'Delayed', 'Received'].map(
                            st => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditPo(po)}
                          aria-label={`Edit ${po.po_number}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-surface-low hover:text-brand-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({
                              kind: 'po',
                              id: po.id,
                              label: po.po_number,
                            })
                          }
                          aria-label={`Delete ${po.po_number}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredPos.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-sm text-ink-muted"
                      >
                        No purchase orders match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'inventory' && (
        <section className="space-y-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <h2 className="text-base font-semibold">
                Inventory, MRP Demand & NRND / EOL Lifecycle
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={invSearch}
                    onChange={e => setInvSearch(e.target.value)}
                    placeholder="Search SKU or material…"
                    className="h-8 pl-8 pr-3 rounded-md border border-hairline text-xs"
                  />
                </div>
                <select
                  value={invSite}
                  onChange={e => setInvSite(e.target.value)}
                  className="h-8 px-2.5 rounded-md border border-hairline text-xs bg-white"
                >
                  <option value="All">All Sites</option>
                  {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={invLifecycle}
                  onChange={e => setInvLifecycle(e.target.value)}
                  className="h-8 px-2.5 rounded-md border border-hairline text-xs bg-white"
                >
                  <option value="All">All Lifecycles</option>
                  {['Active', 'NRND', 'EOL Warning', 'EOL'].map(lc => (
                    <option key={lc} value={lc}>
                      {lc}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={shortageOnly}
                    onChange={e => setShortageOnly(e.target.checked)}
                    className="rounded border-hairline text-brand-600"
                  />
                  <span>Shortages only</span>
                </label>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">SKU / Material</th>
                    <th className="py-3 px-4">Warehouse</th>
                    <th className="py-3 px-4 text-right">On Hand</th>
                    <th className="py-3 px-4 text-right">Available</th>
                    <th className="py-3 px-4 text-right">Safety</th>
                    <th className="py-3 px-4 text-right">MRP Demand</th>
                    <th className="py-3 px-4">Lifecycle / Alt</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {filteredInventory.map(item => {
                    const available = Math.max(0, item.on_hand - item.allocated);
                    const shortage = item.on_hand < item.safety_stock;
                    return (
                      <tr key={item.id} className="hover:bg-surface-low/40">
                        <td className="py-3 px-4">
                          <div className="font-medium">{item.name}</div>
                          <div className="font-mono text-xs text-ink-muted">
                            {item.sku} · ${item.unit_cost}/unit
                          </div>
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">
                          {item.warehouse} ({item.site_code})
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${shortage ? 'text-status-err' : 'text-ink-primary'}`}
                        >
                          {item.on_hand}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-primary">
                          {available}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-secondary">
                          {item.safety_stock}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {item.mrp_demand}
                        </td>
                        <td className="py-3 px-4">
                          <div>
                            <StatusText status={item.lifecycle_status} />
                          </div>
                          {item.alternate_sku && (
                            <div className="font-mono text-[11px] text-ink-muted">
                              Alt: {item.alternate_sku}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockTarget(item);
                              setRestockQty(250);
                            }}
                            title="Restock"
                            className="p-1.5 rounded text-brand-600 hover:bg-brand-600/10"
                          >
                            <PackagePlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditInventory(item)}
                            aria-label={`Edit ${item.sku}`}
                            className="p-1.5 rounded text-ink-secondary hover:bg-surface-low hover:text-brand-600"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({
                                kind: 'inventory',
                                id: item.id,
                                label: item.sku,
                              })
                            }
                            aria-label={`Delete ${item.sku}`}
                            className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredInventory.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-sm text-ink-muted"
                      >
                        No inventory SKUs match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">
                Inbound Shipments & ETA Tracking
              </h2>
              <button
                type="button"
                onClick={openCreateShipment}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-hairline bg-white hover:bg-surface-low text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Shipment</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">Tracking</th>
                    <th className="py-3 px-4">Carrier</th>
                    <th className="py-3 px-4">Route</th>
                    <th className="py-3 px-4">ETA</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {data.shipments.map(sh => (
                    <tr key={sh.id} className="hover:bg-surface-low/40">
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-medium">
                          {sh.tracking_code}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {sh.po_number}
                        </div>
                      </td>
                      <td className="py-3 px-4">{sh.carrier}</td>
                      <td className="py-3 px-4 text-ink-secondary">
                        {sh.origin} → {sh.destination}
                        {sh.delay_reason && (
                          <div className="text-xs text-status-err mt-0.5">
                            {sh.delay_reason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {sh.eta_date}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={sh.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {sh.status !== 'Delivered' && (
                          <button
                            type="button"
                            onClick={() => void markShipmentDelivered(sh.id)}
                            className="text-xs font-medium text-brand-600 hover:underline mr-2"
                          >
                            Delivered
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditShipment(sh)}
                          aria-label={`Edit ${sh.tracking_code}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-surface-low hover:text-brand-600 inline-flex align-middle"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({
                              kind: 'shipment',
                              id: sh.id,
                              label: sh.tracking_code,
                            })
                          }
                          aria-label={`Delete ${sh.tracking_code}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err inline-flex align-middle"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.shipments.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-sm text-ink-muted"
                      >
                        No shipments tracked yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Supplier Modal */}
      <Modal
        open={supModal}
        title={editingSupId ? 'Edit Supplier' : 'Add Supplier'}
        onClose={() => setSupModal(false)}
      >
        <form onSubmit={saveSupplier} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">
              Supplier Name *
            </label>
            <input
              required
              value={supForm.name}
              onChange={e => setSupForm({...supForm, name: e.target.value})}
              className="w-full h-9 px-3 rounded-md border border-hairline"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Category *
              </label>
              <input
                required
                value={supForm.category}
                onChange={e =>
                  setSupForm({...supForm, category: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Country</label>
              <input
                value={supForm.country}
                onChange={e =>
                  setSupForm({...supForm, country: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Contact Name
              </label>
              <input
                value={supForm.contact_name}
                onChange={e =>
                  setSupForm({...supForm, contact_name: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={supForm.contact_email}
                onChange={e =>
                  setSupForm({...supForm, contact_email: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">OTIF %</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={supForm.otif_rate}
                onChange={e =>
                  setSupForm({...supForm, otif_rate: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Quality %
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={supForm.quality_score}
                onChange={e =>
                  setSupForm({
                    ...supForm,
                    quality_score: Number(e.target.value),
                  })
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Lead (days)
              </label>
              <input
                type="number"
                min={1}
                value={supForm.lead_time_days}
                onChange={e =>
                  setSupForm({
                    ...supForm,
                    lead_time_days: Number(e.target.value),
                  })
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={supForm.status}
                onChange={e => setSupForm({...supForm, status: e.target.value})}
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['Preferred', 'Approved', 'Watchlist'].map(st => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button
              type="button"
              onClick={() => setSupModal(false)}
              className="px-4 py-2 rounded-md border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium disabled:opacity-60"
            >
              {editingSupId ? 'Save Changes' : 'Add Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      {/* PO Modal */}
      <Modal
        open={poModal}
        title={editingPoId ? 'Edit Purchase Order' : 'Create Purchase Order'}
        onClose={() => setPoModal(false)}
      >
        <form onSubmit={savePo} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Supplier *</label>
            <select
              value={poForm.supplier_name}
              onChange={e =>
                setPoForm({...poForm, supplier_name: e.target.value})
              }
              className="w-full h-9 px-3 rounded-md border border-hairline bg-white"
            >
              {data.suppliers.map(s => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Items Summary *
            </label>
            <input
              required
              value={poForm.item_summary}
              onChange={e =>
                setPoForm({...poForm, item_summary: e.target.value})
              }
              placeholder="e.g. 500x SiC Power Modules"
              className="w-full h-9 px-3 rounded-md border border-hairline"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Site</label>
              <select
                value={poForm.site_code}
                onChange={e =>
                  setPoForm({...poForm, site_code: e.target.value})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Total (USD)
              </label>
              <input
                type="number"
                min={0}
                value={poForm.total_usd}
                onChange={e =>
                  setPoForm({...poForm, total_usd: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">ETA</label>
              <input
                type="date"
                value={poForm.expected_date}
                onChange={e =>
                  setPoForm({...poForm, expected_date: e.target.value})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={poForm.status}
                onChange={e => setPoForm({...poForm, status: e.target.value})}
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['Issued', 'In Transit', 'Delayed', 'Received'].map(st => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button
              type="button"
              onClick={() => setPoModal(false)}
              className="px-4 py-2 rounded-md border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium disabled:opacity-60"
            >
              {editingPoId ? 'Save PO' : 'Create PO'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Inventory SKU Modal */}
      <Modal
        open={invModal}
        title={editingInvId ? `Edit SKU ${invForm.sku}` : 'Add Inventory SKU'}
        onClose={() => setInvModal(false)}
      >
        <form onSubmit={saveInventory} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input
                required
                disabled={Boolean(editingInvId)}
                value={invForm.sku}
                onChange={e => setInvForm({...invForm, sku: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline disabled:bg-surface-low"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Material Name *
              </label>
              <input
                required
                value={invForm.name}
                onChange={e => setInvForm({...invForm, name: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Warehouse
              </label>
              <input
                value={invForm.warehouse}
                onChange={e =>
                  setInvForm({...invForm, warehouse: e.target.value})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Site</label>
              <select
                value={invForm.site_code}
                onChange={e =>
                  setInvForm({...invForm, site_code: e.target.value})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Unit Cost ($)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={invForm.unit_cost}
                onChange={e =>
                  setInvForm({...invForm, unit_cost: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">On Hand</label>
              <input
                type="number"
                min={0}
                value={invForm.on_hand}
                onChange={e =>
                  setInvForm({...invForm, on_hand: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Allocated
              </label>
              <input
                type="number"
                min={0}
                value={invForm.allocated}
                onChange={e =>
                  setInvForm({...invForm, allocated: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Safety</label>
              <input
                type="number"
                min={0}
                value={invForm.safety_stock}
                onChange={e =>
                  setInvForm({...invForm, safety_stock: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                MRP Demand
              </label>
              <input
                type="number"
                min={0}
                value={invForm.mrp_demand}
                onChange={e =>
                  setInvForm({...invForm, mrp_demand: Number(e.target.value)})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Lifecycle Status
              </label>
              <select
                value={invForm.lifecycle_status}
                onChange={e =>
                  setInvForm({...invForm, lifecycle_status: e.target.value})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {['Active', 'NRND', 'EOL Warning', 'EOL'].map(lc => (
                  <option key={lc} value={lc}>
                    {lc}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Alternate SKU
              </label>
              <input
                value={invForm.alternate_sku}
                onChange={e =>
                  setInvForm({...invForm, alternate_sku: e.target.value})
                }
                placeholder="Optional substitute SKU"
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button
              type="button"
              onClick={() => setInvModal(false)}
              className="px-4 py-2 rounded-md border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium disabled:opacity-60"
            >
              {editingInvId ? 'Save SKU' : 'Add SKU'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Restock Modal */}
      <Modal
        open={Boolean(restockTarget)}
        title={`Restock ${restockTarget?.sku || ''}`}
        onClose={() => setRestockTarget(null)}
      >
        {restockTarget && (
          <form onSubmit={submitRestock} className="space-y-4 text-sm">
            <p className="text-ink-secondary">
              Current stock for <strong>{restockTarget.name}</strong>:{' '}
              <span className="font-mono">{restockTarget.on_hand}</span> units
              (Safety stock:{' '}
              <span className="font-mono">{restockTarget.safety_stock}</span>).
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">
                Quantity to Add
              </label>
              <input
                type="number"
                required
                min={1}
                value={restockQty}
                onChange={e => setRestockQty(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="px-4 py-2 rounded-md border border-hairline"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium disabled:opacity-60"
              >
                Confirm Restock
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Shipment Modal */}
      <Modal
        open={shipModal}
        title={editingShipId ? 'Update Shipment' : 'Add Inbound Shipment'}
        onClose={() => setShipModal(false)}
      >
        <form onSubmit={saveShipment} className="space-y-3.5 text-sm">
          {!editingShipId && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  PO Number *
                </label>
                <input
                  required
                  value={shipForm.po_number}
                  onChange={e =>
                    setShipForm({...shipForm, po_number: e.target.value})
                  }
                  className="w-full h-9 px-3 rounded-md border border-hairline"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Tracking Code (auto if empty)
                </label>
                <input
                  value={shipForm.tracking_code}
                  onChange={e =>
                    setShipForm({...shipForm, tracking_code: e.target.value})
                  }
                  className="w-full h-9 px-3 rounded-md border border-hairline"
                />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Carrier *
              </label>
              <input
                required
                value={shipForm.carrier}
                onChange={e =>
                  setShipForm({...shipForm, carrier: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">ETA Date</label>
              <input
                type="date"
                value={shipForm.eta_date}
                onChange={e =>
                  setShipForm({...shipForm, eta_date: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          {!editingShipId && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Origin *
                </label>
                <input
                  required
                  value={shipForm.origin}
                  onChange={e =>
                    setShipForm({...shipForm, origin: e.target.value})
                  }
                  className="w-full h-9 px-3 rounded-md border border-hairline"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Destination *
                </label>
                <input
                  required
                  value={shipForm.destination}
                  onChange={e =>
                    setShipForm({...shipForm, destination: e.target.value})
                  }
                  className="w-full h-9 px-3 rounded-md border border-hairline"
                />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={shipForm.status}
                onChange={e =>
                  setShipForm({...shipForm, status: e.target.value})
                }
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                {[
                  'In Transit',
                  'Customs Clearance',
                  'Delayed',
                  'Delivered',
                ].map(st => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Delay Reason
              </label>
              <input
                value={shipForm.delay_reason}
                onChange={e =>
                  setShipForm({...shipForm, delay_reason: e.target.value})
                }
                placeholder="Optional note"
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button
              type="button"
              onClick={() => setShipModal(false)}
              className="px-4 py-2 rounded-md border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium disabled:opacity-60"
            >
              {editingShipId ? 'Save Shipment' : 'Add Shipment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={`Confirm Removal`}
        message={`Permanently delete ${confirmTarget?.label || 'this record'} from the SQLite database? This action cannot be undone.`}
        confirmLabel="Delete"
        tone="danger"
        loading={saving}
        onConfirm={() => void executeConfirmDelete()}
        onCancel={() => setConfirmTarget(null)}
      />
    </AppShell>
  );
}
