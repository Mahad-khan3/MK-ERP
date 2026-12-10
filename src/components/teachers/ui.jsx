export { Pill, SectionTitle, Field, inputClass, Modal, ConfirmDialog, EmptyState } from '../students/ui';

export const InfoRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-3 border-b border-[var(--border-primary)] py-2 last:border-0">
    <span className="text-[12px] text-[var(--text-secondary)]">{label}</span>
    <span className="text-right text-[12px] font-semibold text-[var(--text-primary)]">{value || '—'}</span>
  </div>
);

export const StatCard = ({ label, value, icon: Icon, tone = 'text-[var(--accent)]', caption }) => (
  <div className="flex items-center gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 shadow-[var(--glass-shadow)]">
    <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-input)] ${tone}`}>
      <Icon size={20} />
    </span>
    <div className="min-w-0">
      <p className="truncate text-[11px] font-medium text-[var(--text-secondary)]">{label}</p>
      <p className="text-[18px] font-bold text-[var(--text-primary)]">{value}</p>
      {caption ? <p className="text-[10px] text-[var(--text-muted)]">{caption}</p> : null}
    </div>
  </div>
);
