import {Loader2, ShieldAlert} from 'lucide-react';
import type {ReactNode} from 'react';
import {Link, Navigate, useLocation} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';

export function ProtectedRoute({
  children,
  requireAdmin = false,
  requiredPermission,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
  requiredPermission?: string;
}) {
  const {user, loading} = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-3 text-ink-secondary">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600" aria-hidden="true" />
        <p className="text-sm font-medium">Verifying session…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{from: location.pathname}} replace />;
  }

  const isAdmin = user.role === 'Administrator';

  if (requireAdmin && !isAdmin) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface-card border border-hairline-soft rounded-lg p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-status-err-bg text-status-err mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-ink-primary">
            Administrator Access Required
          </h1>
          <p className="text-sm text-ink-secondary">
            Your current role ({user.role}) does not have permission to open this administration console.
          </p>
          <div className="pt-2">
            <Link
              to="/user-dashboard"
              className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              Return to User Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (
    requiredPermission &&
    !isAdmin &&
    !user.permissions.includes(requiredPermission)
  ) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface-card border border-hairline-soft rounded-lg p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-status-warn-bg text-status-warn mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-ink-primary">
            Module Access Restricted
          </h1>
          <p className="text-sm text-ink-secondary">
            An administrator has not enabled access to this module for your account.
          </p>
          <div className="pt-2">
            <Link
              to="/user-dashboard"
              className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              Back to My Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
