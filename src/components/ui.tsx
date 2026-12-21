import {AlertCircle, CheckCircle2, Loader2, X} from 'lucide-react';
import type {ReactNode} from 'react';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div className="space-y-1">
        {eyebrow && (
          <p className="text-xs font-semibold tracking-wide text-brand-600">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-ink-secondary max-w-2xl">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  tone?: 'neutral' | 'blue' | 'ok' | 'warn' | 'err';
}) {
  const valueColor =
    tone === 'blue'
      ? 'text-brand-600'
      : tone === 'ok'
        ? 'text-status-ok'
        : tone === 'warn'
          ? 'text-status-warn'
          : tone === 'err'
            ? 'text-status-err'
            : 'text-ink-primary';

  return (
    <div className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-1.5">
      <div className="text-xs font-medium text-ink-secondary">{label}</div>
      <div className={`font-mono text-2xl font-semibold tabular-nums ${valueColor}`}>
        {value}
      </div>
      {subtext && <div className="text-xs text-ink-muted">{subtext}</div>}
    </div>
  );
}

export function StatusText({status}: {status: string}) {
  const s = status.toLowerCase();
  let cls = 'text-ink-secondary';
  if (
    s.includes('completed') ||
    s.includes('approved') ||
    s.includes('valid') ||
    s.includes('resolved') ||
    s.includes('closed') ||
    s.includes('delivered') ||
    s.includes('received') ||
    s.includes('preferred') ||
    s.includes('adequate') ||
    s === 'active'
  ) {
    cls = 'text-status-ok';
  } else if (
    s.includes('delayed') ||
    s.includes('critical') ||
    s.includes('eol') ||
    s.includes('renewal') ||
    s.includes('hold') ||
    s.includes('out of warranty') ||
    s.includes('low stock') ||
    s.includes('inactive') ||
    s.includes('deactivated')
  ) {
    cls = 'text-status-err';
  } else if (
    s.includes('risk') ||
    s.includes('high') ||
    s.includes('pending') ||
    s.includes('review') ||
    s.includes('nrnd') ||
    s.includes('expiring') ||
    s.includes('watchlist') ||
    s.includes('follow-up') ||
    s.includes('customs') ||
    s.includes('dismissed')
  ) {
    cls = 'text-status-warn';
  } else if (
    s.includes('progress') ||
    s.includes('transit') ||
    s.includes('diagnostics') ||
    s.includes('repair') ||
    s.includes('issued') ||
    s.includes('scheduled')
  ) {
    cls = 'text-brand-600';
  }
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${cls}`}>
      {status}
    </span>
  );
}

export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{id: T; label: string; count?: number}>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
      {tabs.map(tab => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              isActive
                ? 'bg-white text-ink-primary shadow-xs'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className="ml-1.5 font-mono text-[11px] text-ink-muted tabular-nums">
                ({tab.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col bg-surface-card border border-hairline-soft rounded-lg shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-ink-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded flex items-center justify-center text-ink-secondary hover:bg-surface-low hover:text-ink-primary"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <div className="space-y-5 text-sm">
        <p className="text-ink-secondary leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-md border border-hairline text-ink-primary hover:bg-surface-low disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-white font-medium disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-status-err hover:bg-red-700'
                : 'bg-brand-600 hover:bg-brand-700'
            }`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function NoticeBanner({
  tone,
  message,
  onDismiss,
}: {
  tone: 'success' | 'error';
  message: string;
  onDismiss?: () => void;
}) {
  const cls =
    tone === 'success'
      ? 'bg-status-ok-bg border-status-ok/25 text-status-ok'
      : 'bg-status-err-bg border-status-err/25 text-status-err';
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`px-4 py-3 rounded-md border text-sm flex items-center justify-between gap-3 ${cls}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded hover:bg-black/5 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function downloadCsv(
  filename: string,
  rows: Array<Record<string, unknown>>
): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown): string => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    headers.join(','),
    ...rows.map(row => headers.map(h => escapeCell(row[h])).join(',')),
  ].join('\n');
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
