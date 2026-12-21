import {Link} from 'react-router-dom';
import {BrandMark} from './BrandMark';

export function Footer() {
  return (
    <footer className="bg-surface-card border-t border-hairline-soft">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-hairline-soft">
          <div className="md:col-span-5 space-y-3">
            <BrandMark tone="dark" to="/" />
            <p className="text-sm text-ink-secondary max-w-sm leading-relaxed">
              Enterprise manufacturing intelligence connecting production lines, quality compliance, supply chain visibility, and after-sales service in one operational platform.
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-sm font-semibold text-ink-primary">Platform</h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <a href="#features" className="hover:text-ink-primary transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#platform" className="hover:text-ink-primary transition-colors">
                  Overview
                </a>
              </li>
              <li>
                <a href="#solutions" className="hover:text-ink-primary transition-colors">
                  Solutions
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-sm font-semibold text-ink-primary">Company</h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <a href="#about" className="hover:text-ink-primary transition-colors">
                  About
                </a>
              </li>
              <li>
                <a href="#security" className="hover:text-ink-primary transition-colors">
                  Security
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-ink-primary transition-colors">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-sm font-semibold text-ink-primary">Portal Access</h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link to="/login" className="hover:text-ink-primary transition-colors">
                  Enterprise Sign In
                </Link>
              </li>
              <li>
                <Link
                  to="/forgot-password"
                  className="hover:text-ink-primary transition-colors"
                >
                  Password Recovery
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-ink-primary transition-colors">
                  Workspace Dashboard
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-muted">
          <div>
            FactoryIQ Industrial Systems · © {new Date().getFullYear()} All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <span>ISO 27001</span>
            <span aria-hidden="true">·</span>
            <span>SOC 2 Type II</span>
            <span aria-hidden="true">·</span>
            <span>IATF 16949</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
