import {AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, X} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {BrandMark} from '../components/BrandMark';
import {ResilientImage} from '../components/ResilientImage';
import {useAuth} from '../context/AuthContext';

const AUTH_BG_IMAGE = '/src/assets/images/factory_hero_1797847065270.jpg';

export function LoginPage() {
  const {user, loading: authLoading, login} = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath =
    (location.state as {from?: string} | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      navigate(user.role === 'Administrator' ? '/dashboard' : '/user-dashboard', {
        replace: true,
      });
    }
  }, [authLoading, user, navigate]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid corporate work email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const signedIn = await login({
        email: trimmedEmail,
        password,
        rememberMe,
      });
      const defaultPath =
        signedIn.role === 'Administrator' ? '/dashboard' : '/user-dashboard';
      const target =
        fromPath &&
        fromPath !== '/login' &&
        (signedIn.role === 'Administrator' || !fromPath.startsWith('/admin'))
          ? fromPath
          : defaultPath;
      navigate(target, {replace: true});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-canvas">
      {/* Left Side: Navy Brand & Manufacturing Visual */}
      <section className="relative bg-navy-900 text-slate-100 flex flex-col justify-between p-8 sm:p-10 lg:p-14 overflow-hidden min-h-[280px] lg:min-h-screen">
        <ResilientImage
          src={AUTH_BG_IMAGE}
          alt="Automated precision manufacturing facility"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
          fallbackLabel="FactoryIQ Facility"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-navy-900/85 to-navy-900/75" />

        <div className="relative z-10">
          <BrandMark tone="light" to="/" />
        </div>

        <div className="relative z-10 max-w-md space-y-4 my-auto py-8">
          <p className="text-xs font-semibold tracking-wide text-blue-300">
            Enterprise Identity Portal
          </p>
          <h1 className="text-3xl lg:text-[38px] font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
            Welcome to FactoryIQ
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Your manufacturing operations, connected in one place. Sign in with your assigned work account to access your workspace.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-5 border-t border-navy-700 text-xs text-slate-400">
          <span>ISO 27001 · SOC 2 Type II · Protected Access</span>
          <span>4 Global Plants Connected</span>
        </div>
      </section>

      {/* Right Side: Enterprise Login Form */}
      <main className="flex flex-col justify-center items-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-surface-card border border-hairline-soft rounded-lg shadow-sm p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-ink-primary">
                Sign in to your account
              </h2>
              <p className="text-sm text-ink-secondary">
                Enter your work email and password to continue to FactoryIQ.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-md bg-status-err-bg border border-status-err/25 text-status-err text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="workEmail"
                  className="block text-sm font-medium text-ink-primary mb-1.5"
                >
                  Work email address
                </label>
                <input
                  id="workEmail"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-10 px-3 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="passwordInput"
                    className="block text-sm font-medium text-ink-primary"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="passwordInput"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-10 pl-3 pr-10 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(visible => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded text-ink-secondary hover:text-ink-primary"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-hairline text-brand-600 focus:ring-brand-600"
                />
                <span>Remember me on this workstation</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-70 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {submitting && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>{submitting ? 'Signing in…' : 'Sign In'}</span>
              </button>
            </form>

            <div className="pt-4 border-t border-hairline-soft flex items-center justify-between text-xs">
              <span className="text-ink-secondary">Need access or account help?</span>
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                className="font-medium text-brand-600 hover:underline"
              >
                Contact administrator
              </button>
            </div>
          </div>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink-primary transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to FactoryIQ Home</span>
            </Link>
          </div>
        </div>
      </main>

      {/* Contact Administrator Modal */}
      {adminModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
          className="fixed inset-0 z-50 bg-navy-900/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-surface-card border border-hairline-soft rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
              <h3
                id="admin-modal-title"
                className="text-base font-semibold text-ink-primary"
              >
                IT & Access Administration
              </h3>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded flex items-center justify-center text-ink-secondary hover:bg-surface-low hover:text-ink-primary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm text-ink-secondary">
              <p>
                For new plant accounts, role changes, or password resets, reach out to your regional FactoryIQ identity administrator:
              </p>
              <div className="p-3.5 rounded-md bg-surface-low border border-hairline-soft space-y-1.5 text-ink-primary">
                <div>
                  <span className="font-medium">Global Service Desk:</span>{' '}
                  iam-support@factoryiq-corp.com
                </div>
                <div>
                  <span className="font-medium">Internal Extension:</span> #4400
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
