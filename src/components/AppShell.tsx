import {
  BarChart3,
  FileText,
  FolderKanban,
  Headphones,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {useMemo, useState, type ReactNode} from 'react';
import {Link, NavLink, useNavigate} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {BrandMark} from './BrandMark';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: string;
  adminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {to: '/user-dashboard', label: 'User Dashboard', icon: UserCheck},
  {
    to: '/dashboard',
    label: 'Executive Dashboard',
    icon: LayoutDashboard,
    permission: 'dashboard',
  },
  {
    to: '/projects',
    label: 'Projects & Production',
    icon: FolderKanban,
    permission: 'projects',
  },
  {
    to: '/quality',
    label: 'Quality & Compliance',
    icon: ShieldCheck,
    permission: 'quality',
  },
  {
    to: '/supply-chain',
    label: 'Supply Chain & Materials',
    icon: Truck,
    permission: 'supply-chain',
  },
  {
    to: '/service',
    label: 'After-Sales Service',
    icon: Headphones,
    permission: 'service',
  },
  {
    to: '/documents',
    label: 'Documents & Collaboration',
    icon: FileText,
    permission: 'documents',
  },
  {
    to: '/analytics',
    label: 'Analytics & Reports',
    icon: BarChart3,
    permission: 'analytics',
  },
  {
    to: '/admin',
    label: 'Admin Management',
    icon: Users,
    adminOnly: true,
  },
  {to: '/settings', label: 'Settings', icon: Settings},
];

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const {user, logout} = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isAdmin = user?.role === 'Administrator';

  const visibleNavItems = useMemo(() => {
    return ALL_NAV_ITEMS.filter(item => {
      if (item.adminOnly && !isAdmin) return false;
      if (item.permission && !isAdmin) {
        return Boolean(user?.permissions?.includes(item.permission));
      }
      return true;
    });
  }, [isAdmin, user?.permissions]);

  const homePath = isAdmin ? '/dashboard' : '/user-dashboard';

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', {replace: true});
    } finally {
      setSigningOut(false);
    }
  };

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-navy-700 shrink-0">
        <BrandMark tone="light" to={homePath} />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden w-8 h-8 rounded flex items-center justify-center text-slate-300 hover:bg-navy-800"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto py-4 px-3 space-y-1"
        aria-label="Enterprise navigation"
      >
        {visibleNavItems.map(item => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({isActive}) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-navy-800 text-white'
                    : 'text-slate-300 hover:bg-navy-800/70 hover:text-white'
                }`
              }
            >
              {({isActive}) => (
                <>
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-navy-700 space-y-1 shrink-0">
        <Link
          to="/"
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-slate-300 hover:bg-navy-800 hover:text-white transition-colors"
        >
          <Home className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>Public Portal</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-slate-200 hover:bg-navy-800 hover:text-white disabled:opacity-60 transition-colors"
        >
          <LogOut className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>{signingOut ? 'Signing out…' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink-primary">
      <aside className="hidden lg:block w-64 shrink-0 bg-navy-900 border-r border-navy-700 sticky top-0 h-screen">
        {sidebar}
      </aside>

      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] bg-navy-900 h-full shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface-card border-b border-hairline-soft px-5 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-md border border-hairline-soft flex items-center justify-center text-ink-secondary hover:bg-surface-low"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-ink-muted hidden sm:inline">FactoryIQ</span>
              <span className="text-ink-muted hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-ink-primary truncate">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Link to="/settings" className="hidden sm:block text-right hover:opacity-80">
              <div className="text-sm font-medium text-ink-primary leading-tight">
                {user?.name}
              </div>
              <div className="text-xs text-ink-muted leading-tight">
                {user?.role} · {user?.siteCode}
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-hairline text-xs font-medium text-ink-primary hover:bg-surface-low whitespace-nowrap shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
