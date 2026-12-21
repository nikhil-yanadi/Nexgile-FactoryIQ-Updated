import {CheckCircle2, Loader2, ShieldCheck} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {AppShell} from '../components/AppShell';
import {NoticeBanner, PageHeader} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {apiRequest, type UserProfile} from '../lib/api';

interface AuditLogs {
  resetRequests: Array<{id: number; email: string; status: string; requested_at: string}>;
  inquiries: Array<{id: number; reference_code: string; name: string; email: string; company: string; topic: string; created_at: string}>;
}

export function SettingsPage() {
  const {user, refreshUser} = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [siteCode, setSiteCode] = useState(user?.siteCode || 'DE-01');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [auditLogs, setAuditLogs] = useState<AuditLogs | null>(null);

  useEffect(() => {
    if (user?.role === 'Administrator') {
      apiRequest<AuditLogs>('/api/settings/audit-logs')
        .then(setAuditLogs)
        .catch(() => setAuditLogs(null));
    }
  }, [user?.role]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      await apiRequest<{user: UserProfile}>('/api/settings/profile', {
        method: 'PATCH',
        body: JSON.stringify({name, department, siteCode}),
      });
      await refreshUser();
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : 'Unable to save profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdErr(null);
    setSavingPwd(true);
    try {
      await apiRequest('/api/settings/password', {
        method: 'POST',
        body: JSON.stringify({currentPassword, newPassword}),
      });
      setPwdMsg('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <AppShell title="Settings">
      <PageHeader
        eyebrow="Account & Security"
        title="Workspace Settings"
        description="Manage your profile, password credentials, assigned module permissions, and administration logs."
        actions={
          user?.role === 'Administrator' ? (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium text-ink-primary"
            >
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              <span>Admin Management</span>
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <form onSubmit={handleSaveProfile} className="bg-surface-card border border-hairline-soft rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold">Profile Details</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input required value={name} onChange={e => setName(e.target.value)} className="w-full h-10 px-3 rounded-md border border-hairline text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Department</label>
            <input value={department} onChange={e => setDepartment(e.target.value)} className="w-full h-10 px-3 rounded-md border border-hairline text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Primary Site</label>
              <select value={siteCode} onChange={e => setSiteCode(e.target.value)} className="w-full h-10 px-3 rounded-md border border-hairline text-sm bg-white">
                {['DE-01', 'US-02', 'MY-03', 'MX-04'].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Role</label>
              <input disabled value={user?.role || ''} className="w-full h-10 px-3 rounded-md border border-hairline text-sm bg-surface-low text-ink-muted" />
            </div>
          </div>
          {profileErr && <NoticeBanner tone="error" message={profileErr} />}
          {profileMsg && (
            <div className="text-sm text-status-ok flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{profileMsg}</span>
            </div>
          )}
          <div className="pt-2 border-t border-hairline-soft">
            <div className="text-xs font-medium text-ink-secondary mb-1">
              Assigned Permissions
            </div>
            <div className="text-xs text-ink-muted">
              {user?.role === 'Administrator'
                ? 'Full enterprise access across all modules and Admin Management.'
                : user?.permissions?.length
                  ? user.permissions.join(', ')
                  : 'Standard profile access only'}
            </div>
          </div>
          <button type="submit" disabled={savingProfile} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-60">
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Profile</span>
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="bg-surface-card border border-hairline-soft rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold">Change Password</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Current Password</label>
            <input type="password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="w-full h-10 px-3 rounded-md border border-hairline text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">New Password (min 8 characters)</label>
            <input type="password" required minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full h-10 px-3 rounded-md border border-hairline text-sm" />
          </div>
          {pwdErr && <div className="text-sm text-status-err">{pwdErr}</div>}
          {pwdMsg && (
            <div className="text-sm text-status-ok flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{pwdMsg}</span>
            </div>
          )}
          <button type="submit" disabled={savingPwd} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium">
            {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Update Password</span>
          </button>
        </form>
      </div>

      {auditLogs && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">Password Reset Requests</h2>
            </div>
            <ul className="divide-y divide-hairline-soft text-sm">
              {auditLogs.resetRequests.map(r => (
                <li key={r.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <span>{r.email}</span>
                  <span className="font-mono text-xs text-ink-muted">{r.requested_at.slice(0, 16)}</span>
                </li>
              ))}
              {auditLogs.resetRequests.length === 0 && (
                <li className="px-5 py-6 text-xs text-ink-muted">No pending reset requests.</li>
              )}
            </ul>
          </div>

          <div className="bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft">
              <h2 className="text-base font-semibold">Contact Form Inquiries</h2>
            </div>
            <ul className="divide-y divide-hairline-soft text-sm">
              {auditLogs.inquiries.map(i => (
                <li key={i.id} className="px-5 py-3 space-y-0.5">
                  <div className="font-medium">{i.name} · {i.company}</div>
                  <div className="text-xs text-ink-muted">
                    {i.reference_code} · {i.topic} · {i.email}
                  </div>
                </li>
              ))}
              {auditLogs.inquiries.length === 0 && (
                <li className="px-5 py-6 text-xs text-ink-muted">No contact inquiries recorded yet.</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </AppShell>
  );
}
