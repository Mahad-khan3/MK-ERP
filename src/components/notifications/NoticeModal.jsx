import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BellRing } from 'lucide-react';
import { Modal, Field, inputClass } from '../teachers/ui';

const today = () => new Date().toISOString().slice(0, 10);

export const NoticeModal = ({ open, notice, onClose, onSubmit, busy }) => {
  const [form, setForm] = useState({
    title: '', description: '', category: 'General', audience: 'All', pinned: false,
    publishedAt: today(), expiryDate: '',
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      title: notice?.title || '',
      description: notice?.description || '',
      category: notice?.category || 'General',
      audience: notice?.audience || 'All',
      pinned: Boolean(notice?.pinned),
      publishedAt: notice?.publishedAt ? String(notice.publishedAt).slice(0, 10) : today(),
      expiryDate: notice?.expiryDate ? String(notice.expiryDate).slice(0, 10) : '',
    });
  }, [open, notice]);

  if (!notice) return null;

  const submit = () => {
    if (!form.title.trim() || !form.description.trim()) return toast.error('Title and description are required');
    onSubmit({
      ...form,
      publishedAt: form.publishedAt ? new Date(`${form.publishedAt}T00:00:00`).toISOString() : null,
      expiryDate: form.expiryDate ? new Date(`${form.expiryDate}T00:00:00`).toISOString() : null,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={notice._id ? 'Edit Notice' : 'Add New Notice'} subtitle="Share an internal announcement with the school community" icon={BellRing} width="max-w-2xl">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Title"><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="Notice title" /></Field>
          <Field label="Category"><input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className={inputClass} placeholder="General" /></Field>
          <Field label="Audience"><select value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })} className={inputClass}><option>All</option><option>Students</option><option>Teachers</option><option>Employees</option><option>Parents</option></select></Field>
          <Field label="Published Date"><input type="date" value={form.publishedAt} onChange={(event) => setForm({ ...form, publishedAt: event.target.value })} className={inputClass} /></Field>
          <Field label="Expiry Date"><input type="date" value={form.expiryDate} onChange={(event) => setForm({ ...form, expiryDate: event.target.value })} className={inputClass} /></Field>
        </div>
        <Field label="Description"><textarea rows={5} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={inputClass} placeholder="Type the notice details here" /></Field>
        <label className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-primary)]">
          <input type="checkbox" checked={form.pinned} onChange={(event) => setForm({ ...form, pinned: event.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
          Pin to top
        </label>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={submit} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save Notice'}</button>
        </div>
      </div>
    </Modal>
  );
};
