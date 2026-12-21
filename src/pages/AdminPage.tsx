import {
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import {useAuth} from '../context/AuthContext';
import {apiRequest, type UserProfile} from '../lib/api';

interface AdminOverview {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    adminCount: number;
    standardUserCount: number;
    openResetRequests: number;
    totalInquiries: number;
    recentActivityCount: number;
  };
  roleBreakdown: Array<{name: string; value: number; color: string}>;
  usersBySite: Array<{site: string; count: number}>;
  activityByModule: Array<{module: string; count: number}>;
  recentActivities: Array<{
    id: number;
    module: string;
    summary: string;
    actor: string;
    created_at: string;
  }>;
  resetRequests: Array<{
    id: number;
    email: string;
    status: string;
    requested_at: string;
  }>;
  inquiries: Array<{
    id: number;
    reference_code: string;
    name: string;
    email: string;
    company: string;
    topic: string;
    message: string;
    created_at: string;
  }>;
  availablePermissions: string[];
}

const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Executive Dashboard',
  projects: 'Projects & Production',
  quality: 'Quality & Compliance',
  'supply-chain': 'Supply Chain & Materials',
  service: 'After-Sales Service',
  documents: 'Documents & Collaboration',
  analytics: 'Analytics & Reports',
};

const ALL_MODULES = Object.keys(MODULE_LABELS);

const EMPTY_USER_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'User',
  department: 'Operations',
  siteCode: 'DE-01',
  isActive: true,
  permissions: [...ALL_MODULES],
};

export function AdminPage() {
  const {user: currentUser} = useAuth();
  const [tab, setTab] = useState<'overview' | 'users' | 'activity' | 'requests'>(
    'overview'
  );
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activities, setActivities] = useState<AdminOverview['recentActivities']>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  // User filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Activity filters
  const [actSearch, setActSearch] = useState('');
  const [actModule, setActModule] = useState('All');

  // Create / Edit User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [savingUser, setSavingUser] = useState(false);

  // Confirmations
  const [statusTarget, setStatusTarget] = useState<UserProfile | null>(null);
  const [inquiryTarget, setInquiryTarget] = useState<
    AdminOverview['inquiries'][number] | null
  >(null);
  const [viewingInquiry, setViewingInquiry] = useState<
    AdminOverview['inquiries'][number] | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    const res = await apiRequest<AdminOverview>('/api/admin/overview');
    setOverview(res);
  }, []);

  const loadUsers = useCallback(async () => {
    const qs = new URLSearchParams();
    if (userSearch) qs.set('search', userSearch);
    if (roleFilter !== 'All') qs.set('role', roleFilter);
    if (statusFilter !== 'All') qs.set('status', statusFilter);
    const res = await apiRequest<{users: UserProfile[]}>(
      `/api/admin/users?${qs}`
    );
    setUsers(res.users);
  }, [userSearch, roleFilter, statusFilter]);

  const loadActivities = useCallback(async () => {
    const qs = new URLSearchParams();
    if (actSearch) qs.set('search', actSearch);
    if (actModule !== 'All') qs.set('module', actModule);
    qs.set('limit', '120');
    const res = await apiRequest<{
      activities: AdminOverview['recentActivities'];
    }>(`/api/admin/activity?${qs}`);
    setActivities(res.activities);
  }, [actSearch, actModule]);

  const loadAll = useCallback(async () => {
    try {
      await Promise.all([loadOverview(), loadUsers()]);
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load administration data.',
      });
    } finally {
      setLoading(false);
    }
  }, [loadOverview, loadUsers]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === 'activity') {
      loadActivities().catch(err =>
        setNotice({
          tone: 'error',
          message:
            err instanceof Error ? err.message : 'Unable to load activity log.',
        })
      );
    }
  }, [tab, loadActivities]);

  const openCreateUser = () => {
    setEditingUserId(null);
    setUserForm(EMPTY_USER_FORM);
    setUserModalOpen(true);
  };

  const openEditUser = (u: UserProfile) => {
    setEditingUserId(u.id);
    setUserForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      department: u.department,
      siteCode: u.siteCode,
      isActive: u.isActive,
      permissions:
        u.role === 'Administrator'
          ? [...ALL_MODULES]
          : u.permissions.filter(p => p !== 'admin'),
    });
    setUserModalOpen(true);
  };

  const togglePermission = (perm: string) => {
    setUserForm(f => ({
      ...f,
      permissions: f.permissions.includes(perm)
        ? f.permissions.filter(p => p !== perm)
        : [...f.permissions, perm],
    }));
  };

  const saveUser = async (e: FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setNotice(null);
    try {
      if (editingUserId) {
        const payload: Record<string, unknown> = {
          name: userForm.name,
          role: userForm.role,
          department: userForm.department,
          siteCode: userForm.siteCode,
          isActive: userForm.isActive,
          permissions:
            userForm.role === 'Administrator'
              ? [...ALL_MODULES]
              : userForm.permissions,
        };
        if (userForm.password.trim()) {
          payload.password = userForm.password.trim();
        }
        await apiRequest(`/api/admin/users/${editingUserId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotice({tone: 'success', message: 'User account updated.'});
      } else {
        await apiRequest('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify(userForm),
        });
        setNotice({tone: 'success', message: 'New user account created.'});
      }
      setUserModalOpen(false);
      await Promise.all([loadOverview(), loadUsers()]);
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to save user.',
      });
    } finally {
      setSavingUser(false);
    }
  };

  const confirmToggleStatus = async () => {
    if (!statusTarget) return;
    setConfirmLoading(true);
    setNotice(null);
    try {
      const nextActive = !statusTarget.isActive;
      await apiRequest(`/api/admin/users/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({isActive: nextActive}),
      });
      setNotice({
        tone: 'success',
        message: `${statusTarget.name} has been ${nextActive ? 'activated' : 'deactivated'}.`,
      });
      setStatusTarget(null);
      await Promise.all([loadOverview(), loadUsers()]);
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to update user status.',
      });
      setStatusTarget(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const updateResetStatus = async (id: number, status: string) => {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/reset-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      setNotice({tone: 'success', message: 'Reset request status updated.'});
      await loadOverview();
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to update request.',
      });
    }
  };

  const confirmDeleteInquiry = async () => {
    if (!inquiryTarget) return;
    setConfirmLoading(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/inquiries/${inquiryTarget.id}`, {
        method: 'DELETE',
      });
      setNotice({tone: 'success', message: 'Contact inquiry archived.'});
      setInquiryTarget(null);
      await loadOverview();
    } catch (err) {
      setNotice({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to archive inquiry.',
      });
      setInquiryTarget(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  if (loading || !overview) {
    return (
      <AppShell title="Admin Management">
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
          <span>Loading administration console…</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Admin Management">
      <PageHeader
        eyebrow="System Administration & RBAC"
        title="Admin Management Console"
        description="Manage registered users, role assignments, module permissions, account status, reset requests, and audit activity."
        actions={
          <button
            type="button"
            onClick={openCreateUser}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Create User</span>
          </button>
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
          {id: 'overview', label: 'Admin Overview'},
          {
            id: 'users',
            label: 'Users & Permissions',
            count: overview.kpis.totalUsers,
          },
          {id: 'activity', label: 'Activity Log'},
          {
            id: 'requests',
            label: 'Requests & Inquiries',
            count:
              overview.kpis.openResetRequests + overview.kpis.totalInquiries,
          },
        ]}
      />

      {tab === 'overview' && (
        <section className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Total Registered Users"
              value={overview.kpis.totalUsers}
              subtext={`${overview.kpis.activeUsers} active · ${overview.kpis.inactiveUsers} inactive`}
              tone="blue"
            />
            <KpiCard
              label="Administrators"
              value={overview.kpis.adminCount}
              subtext={`${overview.kpis.standardUserCount} standard users`}
            />
            <KpiCard
              label="Open Reset Requests"
              value={overview.kpis.openResetRequests}
              subtext="Pending admin review"
              tone={overview.kpis.openResetRequests > 0 ? 'warn' : 'ok'}
            />
            <KpiCard
              label="Contact Inquiries"
              value={overview.kpis.totalInquiries}
              subtext="Submitted via public portal"
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">Role Distribution</h2>
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={overview.roleBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {overview.roleBreakdown.map(entry => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-4 text-xs text-ink-secondary">
                {overview.roleBreakdown.map(r => (
                  <div key={r.name} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{backgroundColor: r.color}}
                    />
                    <span>
                      {r.name}: <strong className="font-mono">{r.value}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">Users by Plant Site</h2>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.usersBySite}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="site" tick={{fontSize: 12}} />
                    <YAxis allowDecimals={false} tick={{fontSize: 12}} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Users"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold">Activity by Module</h2>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.activityByModule}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="module" tick={{fontSize: 11}} />
                    <YAxis allowDecimals={false} tick={{fontSize: 12}} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Events"
                      fill="#0F172A"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Recent Administrative & Operational Activity
              </h2>
              <button
                type="button"
                onClick={() => setTab('activity')}
                className="text-xs font-medium text-brand-600 hover:underline"
              >
                View full log
              </button>
            </div>
            <ul className="divide-y divide-hairline-soft text-sm">
              {overview.recentActivities.map(act => (
                <li
                  key={act.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-ink-primary mr-2">
                      {act.module}
                    </span>
                    <span className="text-ink-secondary">{act.summary}</span>
                  </div>
                  <div className="text-xs text-ink-muted shrink-0 font-mono">
                    {act.actor} · {act.created_at.slice(0, 16)}
                  </div>
                </li>
              ))}
              {overview.recentActivities.length === 0 && (
                <li className="px-5 py-8 text-center text-sm text-ink-muted">
                  No activity recorded yet.
                </li>
              )}
            </ul>
          </div>
        </section>
      )}

      {tab === 'users' && (
        <section className="space-y-4">
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                placeholder="Search by name, email, department, or site…"
                className="w-full h-9 pl-9 pr-3 rounded-md border border-hairline text-sm"
              />
            </div>
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-hairline text-sm bg-white"
            >
              <option value="All">All Roles</option>
              <option value="Administrator">Administrator</option>
              <option value="User">User</option>
            </select>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-hairline text-sm bg-white"
            >
              <option value="All">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Department / Site</th>
                    <th className="py-3 px-4">Permissions</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Sign-In</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {users.map(u => {
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-surface-low/40">
                        <td className="py-3 px-4">
                          <div className="font-medium text-ink-primary">
                            {u.name} {isSelf && <span className="text-xs text-brand-600">(You)</span>}
                          </div>
                          <div className="text-xs text-ink-muted">{u.email}</div>
                        </td>
                        <td className="py-3 px-4 font-medium">{u.role}</td>
                        <td className="py-3 px-4 text-ink-secondary">
                          <div>{u.department}</div>
                          <div className="font-mono text-xs text-ink-muted">
                            {u.siteCode}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-secondary">
                          {u.role === 'Administrator'
                            ? 'Full Access + Admin'
                            : `${u.permissions.length} of ${ALL_MODULES.length} modules`}
                        </td>
                        <td className="py-3 px-4">
                          <StatusText
                            status={u.isActive ? 'Active' : 'Inactive'}
                          />
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-ink-muted">
                          {u.lastLoginAt ? u.lastLoginAt.slice(0, 16) : 'Never'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditUser(u)}
                              aria-label={`Edit ${u.name}`}
                              className="p-1.5 rounded text-ink-secondary hover:bg-surface-low hover:text-brand-600"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isSelf && u.isActive}
                              onClick={() => setStatusTarget(u)}
                              aria-label={
                                u.isActive
                                  ? `Deactivate ${u.name}`
                                  : `Activate ${u.name}`
                              }
                              title={
                                isSelf && u.isActive
                                  ? 'Cannot deactivate your own account'
                                  : u.isActive
                                    ? 'Deactivate account'
                                    : 'Activate account'
                              }
                              className={`p-1.5 rounded disabled:opacity-30 ${
                                u.isActive
                                  ? 'text-ink-secondary hover:bg-status-err-bg hover:text-status-err'
                                  : 'text-status-ok hover:bg-status-ok-bg'
                              }`}
                            >
                              {u.isActive ? (
                                <UserX className="w-4 h-4" />
                              ) : (
                                <UserCheck className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {users.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-sm text-ink-muted"
                      >
                        No users match your current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'activity' && (
        <section className="space-y-4">
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={actSearch}
                onChange={e => setActSearch(e.target.value)}
                placeholder="Search activity summary or actor…"
                className="w-full h-9 pl-9 pr-3 rounded-md border border-hairline text-sm"
              />
            </div>
            <select
              value={actModule}
              onChange={e => setActModule(e.target.value)}
              className="h-9 px-3 rounded-md border border-hairline text-sm bg-white"
            >
              {[
                'All',
                'Admin',
                'Projects',
                'Production',
                'Quality',
                'Supply Chain',
                'Service',
                'Documents',
              ].map(m => (
                <option key={m} value={m}>
                  {m === 'All' ? 'All Modules' : m}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Summary</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {activities.map(a => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-medium whitespace-nowrap">
                        {a.module}
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">
                        {a.summary}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{a.actor}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-ink-muted whitespace-nowrap">
                        {a.created_at.slice(0, 16)}
                      </td>
                    </tr>
                  ))}
                  {activities.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-10 text-center text-sm text-ink-muted"
                      >
                        No activity events match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'requests' && (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">
                Password Reset Requests
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Requested</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {overview.resetRequests.map(r => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-medium">{r.email}</td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted whitespace-nowrap">
                        {r.requested_at.slice(0, 16)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={r.status}
                          onChange={e =>
                            void updateResetStatus(r.id, e.target.value)
                          }
                          className="h-7 px-2 rounded border border-hairline text-xs bg-white"
                        >
                          <option value="logged_pending_admin">Pending</option>
                          <option value="resolved">Resolved</option>
                          <option value="dismissed">Dismissed</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {overview.resetRequests.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-8 text-center text-sm text-ink-muted"
                      >
                        No password reset requests logged.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">
                Public Contact Inquiries
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-low border-b border-hairline-soft text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4">Inquiry</th>
                    <th className="py-3 px-4">Topic</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {overview.inquiries.map(i => (
                    <tr key={i.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium">
                          {i.name} · {i.company}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {i.reference_code} · {i.email}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-secondary">
                        {i.topic}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewingInquiry(i)}
                          className="text-xs font-medium text-brand-600 hover:underline mr-2"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => setInquiryTarget(i)}
                          aria-label={`Archive ${i.reference_code}`}
                          className="p-1.5 rounded text-ink-secondary hover:bg-status-err-bg hover:text-status-err inline-flex align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {overview.inquiries.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-8 text-center text-sm text-ink-muted"
                      >
                        No contact inquiries recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Create / Edit User Modal */}
      <Modal
        open={userModalOpen}
        title={editingUserId ? 'Edit User Account' : 'Create User Account'}
        onClose={() => setUserModalOpen(false)}
      >
        <form onSubmit={saveUser} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Full Name *
              </label>
              <input
                required
                value={userForm.name}
                onChange={e => setUserForm({...userForm, name: e.target.value})}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Work Email *
              </label>
              <input
                required
                type="email"
                disabled={Boolean(editingUserId)}
                value={userForm.email}
                onChange={e =>
                  setUserForm({...userForm, email: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline disabled:bg-surface-low disabled:text-ink-muted"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Role</label>
              <select
                value={userForm.role}
                onChange={e => setUserForm({...userForm, role: e.target.value})}
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                <option value="User">User</option>
                <option value="Administrator">Administrator</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Site</label>
              <select
                value={userForm.siteCode}
                onChange={e =>
                  setUserForm({...userForm, siteCode: e.target.value})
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
                Account Status
              </label>
              <select
                value={userForm.isActive ? 'active' : 'inactive'}
                onChange={e =>
                  setUserForm({
                    ...userForm,
                    isActive: e.target.value === 'active',
                  })
                }
                className="w-full h-9 px-2 rounded-md border border-hairline bg-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Department
              </label>
              <input
                value={userForm.department}
                onChange={e =>
                  setUserForm({...userForm, department: e.target.value})
                }
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {editingUserId
                  ? 'Reset Password (optional)'
                  : 'Initial Password * (min 8)'}
              </label>
              <input
                type="password"
                required={!editingUserId}
                minLength={8}
                value={userForm.password}
                onChange={e =>
                  setUserForm({...userForm, password: e.target.value})
                }
                placeholder={editingUserId ? 'Leave blank to keep' : ''}
                className="w-full h-9 px-3 rounded-md border border-hairline"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-hairline-soft">
            <div className="text-xs font-semibold text-ink-primary">
              Module Access Permissions
            </div>
            {userForm.role === 'Administrator' ? (
              <p className="text-xs text-status-ok flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Administrators automatically have access to all modules and
                  the Admin Management console.
                </span>
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_MODULES.map(key => (
                  <label
                    key={key}
                    className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer py-1"
                  >
                    <input
                      type="checkbox"
                      checked={userForm.permissions.includes(key)}
                      onChange={() => togglePermission(key)}
                      className="rounded border-hairline text-brand-600 focus:ring-brand-600"
                    />
                    <span>{MODULE_LABELS[key]}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 rounded-md border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-600 text-white font-medium disabled:opacity-60"
            >
              {savingUser && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingUserId ? 'Save Changes' : 'Create User'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(statusTarget)}
        title={
          statusTarget?.isActive ? 'Deactivate Account' : 'Activate Account'
        }
        message={
          statusTarget?.isActive
            ? `Deactivating ${statusTarget.name} (${statusTarget.email}) will immediately end their active session and prevent sign-in until reactivated.`
            : `Reactivating ${statusTarget?.name} (${statusTarget?.email}) will restore their access according to assigned permissions.`
        }
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
        tone={statusTarget?.isActive ? 'danger' : 'primary'}
        loading={confirmLoading}
        onConfirm={() => void confirmToggleStatus()}
        onCancel={() => setStatusTarget(null)}
      />

      <ConfirmModal
        open={Boolean(inquiryTarget)}
        title="Archive Contact Inquiry"
        message={`Remove inquiry ${inquiryTarget?.reference_code} from ${inquiryTarget?.name} (${inquiryTarget?.company}) permanently?`}
        confirmLabel="Archive & Remove"
        tone="danger"
        loading={confirmLoading}
        onConfirm={() => void confirmDeleteInquiry()}
        onCancel={() => setInquiryTarget(null)}
      />

      <Modal
        open={Boolean(viewingInquiry)}
        title={`Inquiry ${viewingInquiry?.reference_code || ''}`}
        onClose={() => setViewingInquiry(null)}
      >
        {viewingInquiry && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 text-xs bg-surface-low p-3 rounded-md border border-hairline-soft">
              <div>
                <div className="text-ink-muted">Name</div>
                <div className="font-medium text-ink-primary">
                  {viewingInquiry.name}
                </div>
              </div>
              <div>
                <div className="text-ink-muted">Company</div>
                <div className="font-medium text-ink-primary">
                  {viewingInquiry.company}
                </div>
              </div>
              <div>
                <div className="text-ink-muted">Email</div>
                <div className="font-medium text-ink-primary">
                  {viewingInquiry.email}
                </div>
              </div>
              <div>
                <div className="text-ink-muted">Topic</div>
                <div className="font-medium text-ink-primary">
                  {viewingInquiry.topic}
                </div>
              </div>
            </div>
            <div className="p-3.5 rounded-md border border-hairline-soft bg-white text-ink-secondary whitespace-pre-wrap leading-relaxed">
              {viewingInquiry.message}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setViewingInquiry(null)}
                className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium text-sm"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
