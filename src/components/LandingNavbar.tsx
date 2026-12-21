import {ArrowRight, Menu, X} from 'lucide-react';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {BrandMark} from './BrandMark';

const NAV_LINKS = [
  {label: 'Home', href: '#home'},
  {label: 'Platform', href: '#platform'},
  {label: 'Solutions', href: '#solutions'},
  {label: 'Features', href: '#features'},
  {label: 'About', href: '#about'},
  {label: 'Contact', href: '#contact'},
];

export function LandingNavbar() {
  const {user} = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryTo = user ? '/dashboard' : '/login';
  const primaryLabel = user ? 'Dashboard' : 'Sign In';

  return (
    <header className="sticky top-0 z-40 h-16 bg-navy-900 border-b border-navy-700 text-slate-100">
      <div className="max-w-[1280px] mx-auto h-full px-5 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <BrandMark tone="light" to="/" />

        <nav
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
          aria-label="Primary navigation"
        >
          {NAV_LINKS.map(link => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-white border-b border-transparent hover:border-blue-400 transition-colors duration-150"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to={primaryTo}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150"
          >
            <span>{primaryLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(open => !open)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-slate-200 hover:bg-navy-800 transition-colors"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-navy-900 border-b border-navy-700 px-5 py-4 space-y-1 shadow-lg">
          {NAV_LINKS.map(link => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-md text-sm font-medium text-slate-200 hover:bg-navy-800 hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
