import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {BrandMark} from '../components/BrandMark';
import {apiRequest} from '../lib/api';

interface ResetResponse {
  recorded: boolean;
  emailDeliveryConfigured: boolean;
  message: string;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    email: string;
    message: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid corporate work email address.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiRequest<ResetResponse>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({email: trimmedEmail}),
        }
      );
      setConfirmation({
        email: trimmedEmail,
        message: response.message,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your reset request right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="h-16 bg-navy-900 border-b border-navy-700 px-5 sm:px-6 lg:px-8 flex items-center justify-between">
        <BrandMark tone="light" to="/" />
        <Link
          to="/login"
          className="text-sm font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0 transition-colors"
        >
          Back to Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-surface-card border border-hairline-soft rounded-lg shadow-sm p-6 sm:p-8">
          {confirmation ? (
            <div className="space-y-5">
              <div className="p-4 rounded-md bg-brand-50 border border-brand-600/20 flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 text-brand-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1.5 text-sm">
                  <h1 className="text-base font-semibold text-ink-primary">
                    Reset request recorded
                  </h1>
                  <p className="text-ink-secondary leading-relaxed">
                    Account requested:{' '}
                    <span className="font-medium text-ink-primary">
                      {confirmation.email}
                    </span>
                  </p>
                  <p className="text-ink-secondary leading-relaxed">
                    {confirmation.message}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/login"
                  className="w-full h-10 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium flex items-center justify-center transition-colors"
                >
                  Return to Sign In
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    setError(null);
                  }}
                  className="w-full h-10 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium text-ink-primary transition-colors"
                >
                  Submit a different email address
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <span className="w-10 h-10 rounded-md bg-brand-50 text-brand-600 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" aria-hidden="true" />
                </span>
                <h1 className="text-2xl font-semibold tracking-tight text-ink-primary pt-1">
                  Reset your password
                </h1>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Enter your work email to log a password recovery request with your FactoryIQ administrator.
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
                    htmlFor="resetEmail"
                    className="block text-sm font-medium text-ink-primary mb-1.5"
                  >
                    Work email address
                  </label>
                  <input
                    id="resetEmail"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full h-10 px-3 rounded-md border border-hairline bg-white text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-70 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {submitting ? 'Submitting…' : 'Submit Reset Request'}
                  </span>
                </button>
              </form>

              <p className="text-xs text-ink-muted leading-relaxed">
                Note: Automated outbound email delivery is not configured in this Phase 1 environment. Reset requests are stored in SQLite for administrator review.
              </p>

              <div className="pt-4 border-t border-hairline-soft text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-ink-muted">
        FactoryIQ Industrial Systems · Enterprise Identity & Access Management
      </footer>
    </div>
  );
}
