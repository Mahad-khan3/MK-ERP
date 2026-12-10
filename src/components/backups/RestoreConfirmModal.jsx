import { useEffect, useState } from 'react';
import { ShieldAlert, Download, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Modal, Pill } from '../teachers/ui';

export const RestoreConfirmModal = ({ open, backup, checks, busy, onClose, onConfirm }) => {
  const [text, setText] = useState('');
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setText('');
    setAgreed(false);
  }, [open, backup]);

  if (!backup) return null;
  const ready = text.trim().toUpperCase() === 'RESTORE' && agreed;

  return (
    <Modal open={open} onClose={onClose} title="Confirm Restore" subtitle="This will replace current school data with the selected backup" icon={ShieldAlert} width="max-w-2xl">
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)]/50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--danger-text)]" />
            <div>
              <p className="text-[13px] font-semibold text-[var(--danger-text)]">Restore is destructive</p>
              <p className="mt-1 text-[12px] leading-5 text-[var(--text-secondary)]">
                All current school records in the included collections will be removed and replaced. An automatic safety backup will be created immediately before restore, and rollback will run if anything fails.
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4 sm:grid-cols-2">
          <div><p className="text-[11px] text-[var(--text-secondary)]">Backup</p><p className="text-[12px] font-semibold text-[var(--text-primary)]">{backup.label || backup.fileName}</p></div>
          <div><p className="text-[11px] text-[var(--text-secondary)]">Created</p><p className="text-[12px] font-semibold text-[var(--text-primary)]">{backup.createdAt ? new Date(backup.createdAt).toLocaleString() : '—'}</p></div>
          <div><p className="text-[11px] text-[var(--text-secondary)]">Documents</p><p className="text-[12px] font-semibold text-[var(--text-primary)]">{checks?.documentCount ?? backup.documentCount}</p></div>
          <div><p className="text-[11px] text-[var(--text-secondary)]">Collections</p><p className="text-[12px] font-semibold text-[var(--text-primary)]">{checks?.collections?.length ?? backup.collections?.length ?? 0}</p></div>
        </div>
        {checks?.warnings?.length ? (
          <div className="space-y-1 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)]/50 p-3">
            {checks.warnings.map((warning, index) => <p key={index} className="text-[11px] text-[var(--warning-text)]">• {warning}</p>)}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="success"><ShieldCheck size={11} /> Checksum verified</Pill>
          <Pill tone="success">School ownership verified</Pill>
          <Pill tone="brand">Automatic safety backup enabled</Pill>
        </div>
        <label className="flex items-start gap-2 text-[12px] text-[var(--text-primary)]">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
          I understand that current data will be replaced and that a safety backup will be created first.
        </label>
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-[var(--text-secondary)]">Type <span className="font-bold text-[var(--danger-text)]">RESTORE</span> to continue</p>
          <input value={text} onChange={(event) => setText(event.target.value)} className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2.5 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--danger-text)] focus:ring-2 focus:ring-[var(--danger-border)]" placeholder="RESTORE" />
        </div>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={() => onConfirm({ confirm: true, confirmationText: text.trim().toUpperCase(), confirmationToken: backup._id })} disabled={!ready || busy} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#EF4444] to-[#DC2626] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50"><Download size={14} /> {busy ? 'Restoring...' : 'Restore Backup'}</button>
        </div>
      </div>
    </Modal>
  );
};
