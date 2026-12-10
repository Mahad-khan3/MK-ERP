import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { downloadBlob } from '../lib/apiClient';
import DashboardLayout from '../components/DashboardLayout';
import { StatCard, Pill, EmptyState, Field, inputClass } from '../components/teachers/ui';
import { RestoreConfirmModal } from '../components/backups/RestoreConfirmModal';
import {
  RefreshCw, Database, Plus, Download, FileJson, History, ShieldCheck,
  RotateCcw, AlertTriangle, CheckCircle2, Clock, HardDrive,
} from 'lucide-react';

const formatBytes = (value) => {
  const bytes = Number(value || 0);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};
const formatDate = (value) => (value ? new Date(value).toLocaleString() : '—');

const TABS = [
  { id: 'overview', label: 'Database Overview', icon: Database },
  { id: 'history', label: 'Backup History', icon: History },
  { id: 'restore', label: 'Restore Backup', icon: RotateCcw },
];

const BackupRestore = () => {
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState({ collections: [], backups: 0, totalDocuments: 0, generatedAt: null });
  const [backups, setBackups] = useState([]);
  const [label, setLabel] = useState('');
  const [selectedBackupId, setSelectedBackupId] = useState('');
  const [checks, setChecks] = useState(null);
  const [restoreModal, setRestoreModal] = useState({ open: false, backup: null });

  const selectedBackup = useMemo(() => backups.find((item) => item._id === selectedBackupId) || null, [backups, selectedBackupId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, backupsRes] = await Promise.all([
        api.get('/api/backups/stats'),
        api.get('/api/backups'),
      ]);
      setStats(statsRes.data || { collections: [], backups: 0, totalDocuments: 0 });
      const rows = backupsRes.data || [];
      setBackups(rows);
      setSelectedBackupId((current) => current && rows.some((item) => item._id === current) ? current : (rows[0]?._id || ''));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load backup data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);
  useEffect(() => { setChecks(null); }, [selectedBackupId]);

  const createBackup = async () => {
    setBusy(true);
    try {
      const res = await api.post('/api/backups', { label: label.trim() || 'Manual backup' });
      toast.success('Backup created successfully');
      setLabel('');
      setSelectedBackupId(res.data._id);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create backup');
    } finally {
      setBusy(false);
    }
  };

  const downloadBackup = async (backup, format) => {
    setBusy(true);
    try {
      const res = await api.get(`/api/backups/${backup._id}/download`, { params: { format }, responseType: 'blob' });
      const filename = format === 'json' ? backup.fileName.replace(/\.gz$/i, '') : backup.fileName;
      downloadBlob(res.data, filename);
      toast.success('Backup file downloaded');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download backup');
    } finally {
      setBusy(false);
    }
  };

  const runSafetyChecks = async (backup = selectedBackup) => {
    if (!backup) return toast.error('Select a backup first');
    setBusy(true);
    try {
      const res = await api.post(`/api/backups/${backup._id}/validate`);
      setChecks(res.data);
      toast.success('Backup safety checks passed');
      return res.data;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Backup safety checks failed');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const openRestore = async (backup = selectedBackup) => {
    if (!backup) return toast.error('Select a backup first');
    const result = await runSafetyChecks(backup);
    if (result) setRestoreModal({ open: true, backup });
  };

  const confirmRestore = async (payload) => {
    if (!restoreModal.backup) return;
    setBusy(true);
    try {
      const res = await api.post(`/api/backups/${restoreModal.backup._id}/restore`, payload);
      toast.success(res.data.message || 'Backup restored');
      setRestoreModal({ open: false, backup: null });
      setChecks(null);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Restore failed');
    } finally {
      setBusy(false);
    }
  };

  const statusTone = (status) => {
    if (status === 'Completed' || status === 'Restored') return 'success';
    if (status === 'Failed' || status === 'RolledBack') return 'danger';
    if (status === 'Restoring') return 'warning';
    return 'neutral';
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold text-[var(--text-primary)]">Backup & Restore</h1>
            <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Manual database backups, verified downloads and protected restore with automatic safety backup and rollback.</p>
          </div>
          <button onClick={() => { loadData(); }} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><RefreshCw size={14} /> Refresh</button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Documents" value={stats.totalDocuments || 0} icon={Database} />
          <StatCard label="Collections" value={stats.collections?.length || 0} icon={HardDrive} tone="text-[#10B981]" />
          <StatCard label="Backups" value={stats.backups || 0} icon={History} tone="text-[#3B82F6]" />
          <StatCard label="Last Generated" value={stats.generatedAt ? new Date(stats.generatedAt).toLocaleTimeString() : '—'} icon={Clock} tone="text-[#F59E0B]" />
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map(({ id, label: itemLabel, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition ${tab === id ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
              <Icon size={14} /> {itemLabel}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr,360px]">
            <div className="overflow-hidden rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--glass-shadow)]">
              <div className="border-b border-[var(--border-primary)] px-5 py-4"><h2 className="text-[15px] font-semibold text-[var(--text-primary)]">School Data Collections</h2><p className="mt-1 text-[11px] text-[var(--text-secondary)]">These collections are included in each school backup. Backup history itself is excluded from restore.</p></div>
              <div className="max-h-[620px] overflow-y-auto">
                {stats.collections?.length ? (
                  <table className="w-full text-left text-[12px]">
                    <thead className="sticky top-0 bg-[var(--bg-input)] text-[11px] uppercase text-[var(--text-secondary)]"><tr><th className="px-5 py-3">Collection</th><th className="px-5 py-3">Mongo Collection</th><th className="px-5 py-3">Documents</th></tr></thead>
                    <tbody className="divide-y divide-[var(--border-primary)]">
                      {stats.collections.map((item) => (
                        <tr key={item.name} className="hover:bg-[var(--bg-hover)]"><td className="px-5 py-2.5 font-semibold text-[var(--text-primary)]">{item.name}</td><td className="px-5 py-2.5 text-[var(--text-secondary)]">{item.collection}</td><td className="px-5 py-2.5 text-[var(--text-secondary)]">{item.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                ) : <EmptyState icon={Database} title="No collection data" message="Collection statistics will appear here." />}
              </div>
            </div>
            <div className="space-y-4">
              <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)]">
                <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-light)] text-[var(--accent)]"><Plus size={19} /></span><div><h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Manual Backup</h2><p className="text-[11px] text-[var(--text-secondary)]">Snapshot all school-owned collections now.</p></div></div>
                <div className="mt-4 space-y-3">
                  <Field label="Backup Label"><input value={label} onChange={(event) => setLabel(event.target.value)} className={inputClass} placeholder="e.g. Before admissions" /></Field>
                  <button onClick={createBackup} disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-2.5 text-[12px] font-semibold text-white disabled:opacity-50"><Database size={14} /> {busy ? 'Creating...' : 'Create Backup'}</button>
                </div>
              </div>
              <div className="rounded-[20px] border border-[var(--success-border)] bg-[var(--success-bg)]/40 p-4">
                <div className="flex items-start gap-3"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-[var(--success-text)]" /><div><p className="text-[12px] font-semibold text-[var(--success-text)]">Restore protection is enabled</p><p className="mt-1 text-[11px] leading-5 text-[var(--text-secondary)]">Every restore requires checksum and ownership checks, an automatic pre-restore backup, typed confirmation, and automatic rollback on failure.</p></div></div>
              </div>
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--glass-shadow)]">
            {backups.length ? (
              <table className="w-full min-w-[980px] text-left text-[12px]">
                <thead className="bg-[var(--bg-input)] text-[11px] uppercase text-[var(--text-secondary)]">
                  <tr><th className="px-4 py-3">Backup</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Documents</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-primary)]">
                  {backups.map((backup) => (
                    <tr key={backup._id} className="hover:bg-[var(--bg-hover)]">
                      <td className="px-4 py-3"><p className="font-semibold text-[var(--text-primary)]">{backup.label || backup.fileName}</p><p className="max-w-[220px] truncate text-[11px] text-[var(--text-secondary)]">{backup.fileName}</p></td>
                      <td className="px-4 py-3"><Pill tone={backup.type === 'PreRestore' ? 'warning' : 'brand'}>{backup.type}</Pill></td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{backup.documentCount}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{formatBytes(backup.size)}</td>
                      <td className="px-4 py-3"><Pill tone={statusTone(backup.status)}>{backup.status}</Pill></td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDate(backup.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => downloadBackup(backup, 'gz')} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)]" title="Download compressed backup"><Download size={13} /></button>
                          <button onClick={() => downloadBackup(backup, 'json')} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)]" title="Download JSON backup"><FileJson size={13} /></button>
                          <button onClick={() => { setSelectedBackupId(backup._id); setChecks(null); setTab('restore'); }} className="rounded-lg border border-[var(--border-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent)]">Restore</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <EmptyState icon={History} title="No backups yet" message="Create a manual backup to start your backup history." />}
          </div>
        )}

        {tab === 'restore' && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px,1fr]">
            <div className="space-y-4 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div><h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Select Backup</h2><p className="text-[11px] text-[var(--text-secondary)]">Safety checks run before the confirmation step.</p></div>
              <Field label="Available Backups"><select value={selectedBackupId} onChange={(event) => setSelectedBackupId(event.target.value)} className={inputClass}><option value="">Select a backup</option>{backups.map((backup) => <option key={backup._id} value={backup._id}>{backup.label || backup.fileName} · {formatDate(backup.createdAt)}</option>)}</select></Field>
              {selectedBackup && (
                <div className="space-y-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-3 text-[11px] text-[var(--text-secondary)]">
                  <p><span className="font-semibold text-[var(--text-primary)]">Status:</span> {selectedBackup.status}</p>
                  <p><span className="font-semibold text-[var(--text-primary)]">Documents:</span> {selectedBackup.documentCount}</p>
                  <p><span className="font-semibold text-[var(--text-primary)]">Size:</span> {formatBytes(selectedBackup.size)}</p>
                  <p className="break-all"><span className="font-semibold text-[var(--text-primary)]">Checksum:</span> {selectedBackup.checksum}</p>
                </div>
              )}
              <button onClick={() => runSafetyChecks()} disabled={!selectedBackup || busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] py-2.5 text-[12px] font-semibold text-[var(--accent)] disabled:opacity-50"><ShieldCheck size={14} /> Run Safety Checks</button>
              <button onClick={() => openRestore()} disabled={!selectedBackup || busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#EF4444] to-[#DC2626] py-2.5 text-[12px] font-semibold text-white disabled:opacity-50"><RotateCcw size={14} /> Proceed to Restore</button>
            </div>
            <div className="space-y-4">
              {checks ? (
                <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-primary)] pb-3"><h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Safety Check Report</h3><Pill tone="success"><CheckCircle2 size={11} /> All checks passed</Pill></div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard label="Documents" value={checks.documentCount} icon={Database} />
                    <StatCard label="Collections" value={checks.collections?.length || 0} icon={HardDrive} tone="text-[#10B981]" />
                    <StatCard label="File Size" value={formatBytes(checks.size)} icon={FileJson} tone="text-[#3B82F6]" />
                    <StatCard label="Verified" value={checks.verifiedAt ? new Date(checks.verifiedAt).toLocaleTimeString() : '—'} icon={Clock} tone="text-[#F59E0B]" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Pill tone="success">Checksum verified</Pill>
                    <Pill tone="success">School ownership verified</Pill>
                    <Pill tone="success">Metadata count verified</Pill>
                    <Pill tone="brand">Automatic safety backup will be created</Pill>
                  </div>
                  {checks.warnings?.length ? (
                    <div className="mt-4 space-y-1 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)]/50 p-3">
                      {checks.warnings.map((warning, index) => <p key={index} className="flex items-center gap-2 text-[11px] text-[var(--warning-text)]"><AlertTriangle size={12} /> {warning}</p>)}
                    </div>
                  ) : null}
                  <div className="mt-4 max-h-[260px] overflow-y-auto rounded-xl border border-[var(--border-primary)]">
                    <table className="w-full text-left text-[11px]">
                      <thead className="sticky top-0 bg-[var(--bg-input)] text-[var(--text-secondary)]"><tr><th className="px-3 py-2">Collection</th><th className="px-3 py-2">Documents</th></tr></thead>
                      <tbody className="divide-y divide-[var(--border-primary)]">{checks.collections?.map((item) => <tr key={item.name}><td className="px-3 py-2 text-[var(--text-primary)]">{item.name}</td><td className="px-3 py-2 text-[var(--text-secondary)]">{item.count}</td></tr>)}</tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState icon={ShieldCheck} title="No safety report yet" message="Select a backup and run safety checks to inspect it before restore." />
              )}
            </div>
          </div>
        )}
      </div>

      <RestoreConfirmModal open={restoreModal.open} backup={restoreModal.backup} checks={checks} busy={busy} onClose={() => setRestoreModal({ open: false, backup: null })} onConfirm={confirmRestore} />
    </DashboardLayout>
  );
};

export default BackupRestore;
