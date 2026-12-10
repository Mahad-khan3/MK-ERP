import { X, AlertTriangle } from 'lucide-react';

const tones = {
  brand: 'bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent-border)]',
  success: 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning-border)]',
  neutral: 'bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-primary)]',
};

export const Pill = ({ tone = 'brand', children, className = '' }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tones[tone] || tones.brand} ${className}`}>
    {children}
  </span>
);

export const SectionTitle = ({ children, action }) => (
  <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--border-primary)] pb-3">
    <h4 className="text-[15px] font-semibold text-[var(--text-primary)]">{children}</h4>
    {action}
  </div>
);

export const Field = ({ label, children, hint, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] text-[var(--text-muted)]">{hint}</span>}
  </label>
);

export const inputClass = 'w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2.5 text-[13px] text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)] placeholder:text-[var(--text-muted)]';

export const Modal = ({ open, onClose, title, subtitle, icon: Icon, children, width = 'max-w-3xl', footer }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-overlay)] p-3 backdrop-blur-sm sm:p-6">
      <div className={`flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-[24px] border border-[var(--border-primary)] bg-[var(--bg-card-solid)] shadow-[0_24px_60px_rgba(30,27,75,0.28)]`}>
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-primary)] bg-[var(--bg-input)]/60 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-white shadow-[0_6px_16px_rgba(124,58,237,0.25)]">
                <Icon size={19} />
              </span>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-[18px] font-bold text-[var(--text-primary)]">{title}</h3>
              {subtitle && <p className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">{subtitle}</p>}
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="border-t border-[var(--border-primary)] bg-[var(--bg-input)]/40 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
};

export const ConfirmDialog = ({ open, title, message, confirmLabel = 'Confirm', tone = 'danger', busy, onConfirm, onCancel }) => {
  const confirmTone = tone === 'danger'
    ? 'bg-gradient-to-r from-[#EF4444] to-[#DC2626]'
    : 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)]';
  return (
    <Modal open={open} onClose={onCancel} title={title} width="max-w-md" icon={AlertTriangle}>
      <p className="text-[13px] leading-6 text-[var(--text-secondary)]">{message}</p>
      <div className="mt-6 flex gap-3">
        <button onClick={onCancel} className="flex-1 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2.5 text-[13px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
          Cancel
        </button>
        <button onClick={onConfirm} disabled={busy} className={`flex-1 rounded-xl ${confirmTone} py-2.5 text-[13px] font-semibold text-white shadow-lg transition hover:opacity-90 disabled:opacity-60`}>
          {busy ? 'Please wait...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

export const EmptyState = ({ icon: Icon, title, message }) => (
  <div className="flex flex-col items-center justify-center rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] py-14 text-center">
    {Icon && <Icon size={30} className="mb-3 text-[var(--accent)]" />}
    <p className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</p>
    <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{message}</p>
  </div>
);
