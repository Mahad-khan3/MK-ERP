import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  UserRound, Pencil, ArrowUpRight, LogOut, LogIn, Printer, Trash2,
  CheckCircle2, Clock, Wallet, BookOpen, Plus,
  Calendar, Phone, MapPin, GraduationCap, Receipt, Download
} from 'lucide-react';
import { Modal, Field, SectionTitle, Pill, inputClass, ConfirmDialog } from './ui';

const TABS = [
  { key: 'overview', label: 'Overview', icon: UserRound },
  { key: 'academic', label: 'Academic', icon: GraduationCap },
  { key: 'fees', label: 'Fees', icon: Wallet },
  { key: 'diary', label: 'Diary', icon: BookOpen },
];

const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;
const dateLabel = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB');
};
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

const InfoRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-3 border-b border-[var(--border-primary)] py-2 last:border-0">
    <span className="text-[12px] text-[var(--text-secondary)]">{label}</span>
    <span className="text-right text-[12px] font-semibold text-[var(--text-primary)]">{value || '—'}</span>
  </div>
);

const StudentProfileModal = ({ open, detail, onClose, onRefresh, onEdit, onPrint, classes = [], sections = [] }) => {
  const [tab, setTab] = useState('overview');
  const [busy, setBusy] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [syllabus, setSyllabus] = useState([]);
  const [promoteForm, setPromoteForm] = useState({ mode: 'Promote', class: '', section: '', note: '' });
  const [dropForm, setDropForm] = useState({ reason: '', date: new Date().toISOString().slice(0, 10) });
  const [diaryForm, setDiaryForm] = useState({ title: '', description: '', category: 'General', date: new Date().toISOString().slice(0, 10) });
  const [payForm, setPayForm] = useState({ month: 'January', year: new Date().getFullYear(), amount: '', full: true });

  const student = detail?.student;
  const feeHistory = detail?.feeHistory || [];
  const diary = detail?.diary || [];

  useEffect(() => {
    if (open) {
      setTab('overview');
      setPromoteForm({ mode: 'Promote', class: '', section: student?.section || '', note: '' });
      setDropForm({ reason: '', date: new Date().toISOString().slice(0, 10) });
    }
  }, [open, student?._id]);

  useEffect(() => {
    if (!open || !student?.class || tab !== 'academic') return;
    axios.get(`/api/students/syllabus/${encodeURIComponent(student.class)}`, { headers: authHeaders() })
      .then((res) => setSyllabus(res.data?.entries || []))
      .catch(() => setSyllabus([]));
  }, [open, student?.class, tab]);

  if (!student) return null;

  const run = async (task, successMessage) => {
    setBusy(true);
    try {
      await task();
      toast.success(successMessage);
      await onRefresh();
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Action failed');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handlePromote = async () => {
    const ok = await run(
      () => axios.put(`/api/students/${student._id}/promote`, promoteForm, { headers: authHeaders() }),
      'Class updated successfully'
    );
    if (ok) setPromoteOpen(false);
  };

  const handleDrop = async () => {
    const ok = await run(
      () => axios.put(`/api/students/${student._id}/drop`, dropForm, { headers: authHeaders() }),
      'Student dropped. Records preserved.'
    );
    if (ok) setDropOpen(false);
  };

  const handleRejoin = () => run(
    () => axios.put(`/api/students/${student._id}/rejoin`, {}, { headers: authHeaders() }),
    'Student rejoined successfully'
  );

  const handleDiaryAdd = async () => {
    if (!diaryForm.title.trim()) return toast.error('Diary title is required');
    const ok = await run(
      () => axios.post(`/api/students/${student._id}/diary`, diaryForm, { headers: authHeaders() }),
      'Diary entry added'
    );
    if (ok) setDiaryForm({ title: '', description: '', category: 'General', date: new Date().toISOString().slice(0, 10) });
  };

  const handleDiaryDelete = (entryId) => run(
    () => axios.delete(`/api/students/${student._id}/diary/${entryId}`, { headers: authHeaders() }),
    'Diary entry removed'
  );

  const handlePayment = async () => {
    const amount = payForm.full ? student.monthlyFee : Number(payForm.amount);
    const ok = await run(
      () => axios.post('/api/fees', {
        student: student._id,
        month: payForm.month,
        year: payForm.year,
        monthlyFee: student.monthlyFee,
        paidAmount: amount,
      }, { headers: authHeaders() }),
      'Fee submitted and receipt generated'
    );
    if (ok) setPayForm((prev) => ({ ...prev, amount: '', full: true }));
  };

  const downloadHtml = async (url, filename) => {
    try {
      const response = await axios.get(url, { headers: authHeaders(), responseType: 'blob' });
      const objectUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/html' }));
      const link = document.createElement('a');
      link.href = objectUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (error) {
      toast.error('Unable to download document');
    }
  };

  const statusTone = student.status === 'Active' ? 'success' : student.status === 'Dropped' ? 'danger' : 'warning';
  const paid = (Number(detail.totalDue) || 0) <= 0;

  const footer = (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={onEdit} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
        <Pencil size={14} /> Edit
      </button>
      <button onClick={() => setPromoteOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
        <ArrowUpRight size={14} /> Promote / Jump
      </button>
      {student.status === 'Dropped' ? (
        <button onClick={handleRejoin} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-3.5 py-2 text-[12px] font-semibold text-[var(--success-text)] transition hover:opacity-80 disabled:opacity-50">
          <LogIn size={14} /> Rejoin
        </button>
      ) : (
        <button onClick={() => setDropOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--warning-bg)] px-3.5 py-2 text-[12px] font-semibold text-[var(--warning-text)] transition hover:opacity-80">
          <LogOut size={14} /> Drop
        </button>
      )}
      <button onClick={() => onPrint(student)} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
        <Printer size={14} /> Admission Form
      </button>
      <button onClick={() => setDeleteOpen(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[var(--danger-bg)] px-3.5 py-2 text-[12px] font-semibold text-[var(--danger-text)] transition hover:opacity-80">
        <Trash2 size={14} /> Archive
      </button>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={student.name}
        subtitle={`${student.studentId || 'ID pending'} · ${student.class} – ${student.section} · Roll ${student.rollNumber || '—'}`}
        icon={UserRound}
        width="max-w-5xl"
        footer={footer}
      >
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-[24px] font-bold text-white shadow-[0_8px_22px_rgba(124,58,237,0.28)]">
            {student.photo ? <img src={student.photo} alt="" className="h-full w-full object-cover" /> : (student.name || 'S').split(' ').map((part) => part[0]).slice(0, 2).join('')}
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={statusTone}>{student.status || 'Active'}</Pill>
              <Pill tone={paid ? 'success' : 'danger'}>{paid ? <CheckCircle2 size={12} /> : <Clock size={12} />}{paid ? 'Fee Clear' : `${money(detail.totalDue)} Due`}</Pill>
              {student.admissionNumber && <Pill tone="neutral">{student.admissionNumber}</Pill>}
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1"><Phone size={13} /> {student.parentPhone || student.studentPhone || '—'}</span>
              <span className="inline-flex items-center gap-1"><Calendar size={13} /> Admitted {dateLabel(student.admissionDate)}</span>
              <span className="inline-flex items-center gap-1"><MapPin size={13} /> {student.address || '—'}</span>
            </p>
          </div>
        </div>

        <div className="mb-5 flex gap-1.5 overflow-x-auto rounded-xl bg-[var(--bg-input)] p-1.5">
          {TABS.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.key} onClick={() => setTab(item.key)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition ${tab === item.key ? 'bg-[var(--bg-card-solid)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Personal Details</SectionTitle>
              <InfoRow label="Student Name" value={student.name} />
              <InfoRow label="Father Name" value={student.fatherName} />
              <InfoRow label="Date of Birth" value={dateLabel(student.dateOfBirth)} />
              <InfoRow label="Gender" value={student.gender} />
              <InfoRow label="Contact Number" value={student.studentPhone} />
              <InfoRow label="Parent Contact" value={student.parentPhone} />
              <InfoRow label="Address" value={student.address} />
            </div>
            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Fee Summary</SectionTitle>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div><p className="text-[16px] font-bold text-[var(--text-primary)]">{money(student.monthlyFee)}</p><p className="text-[11px] text-[var(--text-secondary)]">Monthly</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--success-text)]">{money(detail.totalPaid)}</p><p className="text-[11px] text-[var(--text-secondary)]">Paid</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--danger-text)]">{money(detail.totalDue)}</p><p className="text-[11px] text-[var(--text-secondary)]">Due</p></div>
                </div>
                <p className="mt-3 rounded-lg bg-[var(--bg-card)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">Current month: <strong className="text-[var(--text-primary)]">{detail.currentMonthStatus?.paymentStatus}</strong> · Concession {money(student.feeConcession)}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Activity Timeline</SectionTitle>
                <div className="max-h-44 space-y-2 overflow-y-auto text-[12px]">
                  {[...(student.classHistory || []), ...(student.statusHistory || [])]
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .slice(0, 8)
                    .map((entry) => (
                      <div key={entry.entryId || entry.date} className="flex items-start gap-2 rounded-lg bg-[var(--bg-card)] px-3 py-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                        <div><p className="font-semibold text-[var(--text-primary)]">{entry.action}{entry.toClass ? ` → ${entry.toClass}` : ''}</p><p className="text-[11px] text-[var(--text-secondary)]">{dateLabel(entry.date)} {entry.note || entry.reason || ''}</p></div>
                      </div>
                    ))}
                  {!(student.classHistory || []).length && !(student.statusHistory || []).length && <p className="py-3 text-center text-[var(--text-muted)]">No activity recorded yet</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'academic' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Academic Information</SectionTitle>
              <InfoRow label="Academic Year" value={student.academicInfo?.academicYear} />
              <InfoRow label="Current Class" value={`${student.class} – ${student.section}`} />
              <InfoRow label="Roll Number" value={student.rollNumber} />
              <InfoRow label="Previous School" value={student.previousSchool} />
              <InfoRow label="Previous Class" value={student.academicInfo?.previousClass} />
              <InfoRow label="Previous Result" value={student.academicInfo?.previousResult} />
              <InfoRow label="Subjects" value={(student.academicInfo?.subjects || []).join(', ')} />
              <InfoRow label="Notes" value={student.academicInfo?.notes} />
            </div>
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Class-wise Syllabus</SectionTitle>
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {syllabus.length === 0 && <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">No syllabus added for {student.class} yet.</p>}
                {syllabus.map((entry) => (
                  <div key={entry.entryId} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3">
                    <div className="flex items-center justify-between gap-2"><p className="text-[13px] font-semibold text-[var(--text-primary)]">{entry.title}</p><Pill tone="neutral">{entry.subject}</Pill></div>
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{entry.description || 'No description'} · {entry.term}</p>
                    {entry.materialUrl && <a href={entry.materialUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--accent)]"><Download size={12} /> Material</a>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'fees' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4 lg:grid-cols-[1fr_1.2fr]">
              <div>
                <SectionTitle>Submit Fee</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Month"><select value={payForm.month} onChange={(e) => setPayForm({ ...payForm, month: e.target.value })} className={inputClass}>{['January','February','March','April','May','June','July','August','September','October','November','December'].map((m) => <option key={m}>{m}</option>)}</select></Field>
                  <Field label="Year"><input type="number" value={payForm.year} onChange={(e) => setPayForm({ ...payForm, year: Number(e.target.value) })} className={inputClass} /></Field>
                </div>
                <label className="mt-3 flex items-center gap-2 text-[12px] text-[var(--text-primary)]"><input type="checkbox" checked={payForm.full} onChange={(e) => setPayForm({ ...payForm, full: e.target.checked })} className="accent-[var(--accent)]" /> Full fee ({money(student.monthlyFee)})</label>
                {!payForm.full && <div className="mt-2"><Field label="Amount (PKR)"><input type="number" min="0" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className={inputClass} /></Field></div>}
                <button onClick={handlePayment} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"><Wallet size={14} /> Submit Payment</button>
              </div>
              <div>
                <SectionTitle>Pending Fee Records</SectionTitle>
                {feeHistory.filter((fee) => (fee.remainingAmount || 0) > 0).length === 0 ? (
                  <p className="py-5 text-center text-[12px] text-[var(--success-text)]">No pending fees. All clear!</p>
                ) : (
                  <div className="max-h-52 space-y-2 overflow-y-auto">
                    {feeHistory.filter((fee) => (fee.remainingAmount || 0) > 0).map((fee) => (
                      <div key={fee._id} className="flex items-center justify-between rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-[12px]">
                        <span className="text-[var(--text-primary)]">{fee.month} {fee.year}</span>
                        <span className="font-semibold text-[var(--danger-text)]">{money(fee.remainingAmount)} due</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Fee History &amp; Digital Records</SectionTitle>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {feeHistory.length === 0 && <p className="py-5 text-center text-[12px] text-[var(--text-muted)]">No fee records yet</p>}
                {feeHistory.map((fee) => (
                  <div key={fee._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2.5 text-[12px]">
                    <div className="flex items-center gap-2"><span className="font-semibold text-[var(--text-primary)]">{fee.month} {fee.year}</span><Pill tone={fee.paymentStatus === 'Paid' ? 'success' : fee.paymentStatus === 'Partially Paid' ? 'warning' : 'danger'}>{fee.paymentStatus}</Pill></div>
                    <div className="flex items-center gap-3"><span className="text-[var(--text-secondary)]">Paid {money(fee.paidAmount)}</span>{fee.receiptNumber && <span className="text-[var(--text-muted)]">#{fee.receiptNumber.slice(0, 8)}</span>}
                      {fee.paymentStatus === 'Paid' && <button onClick={() => downloadHtml(`/api/fees/receipt/month/${fee._id}`, `receipt-${fee.receiptNumber || fee._id}.html`)} className="rounded-lg bg-[var(--accent-light)] p-1.5 text-[var(--accent)]" title="Print fee receipt"><Receipt size={14} /></button>}
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => downloadHtml(`/api/fees/receipt/${student._id}`, `fee-statement-${student.name.replace(/\s+/g, '-')}.html`)} className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--accent)]"><Printer size={13} /> Download complete fee statement</button>
            </div>
          </div>
        )}

        {tab === 'diary' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.3fr]">
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>New Diary Entry</SectionTitle>
              <div className="space-y-3">
                <Field label="Title"><input value={diaryForm.title} onChange={(e) => setDiaryForm({ ...diaryForm, title: e.target.value })} className={inputClass} placeholder="e.g. Parent meeting" /></Field>
                <Field label="Date"><input type="date" value={diaryForm.date} onChange={(e) => setDiaryForm({ ...diaryForm, date: e.target.value })} className={inputClass} /></Field>
                <Field label="Category"><select value={diaryForm.category} onChange={(e) => setDiaryForm({ ...diaryForm, category: e.target.value })} className={inputClass}>{['General','Academic','Behavior','Attendance','Health','Achievement','Notice'].map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Description"><textarea rows="3" value={diaryForm.description} onChange={(e) => setDiaryForm({ ...diaryForm, description: e.target.value })} className={`${inputClass} resize-none`} /></Field>
                <button onClick={handleDiaryAdd} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"><Plus size={14} /> Add Entry</button>
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Student Diary</SectionTitle>
              <div className="max-h-96 space-y-2 overflow-y-auto">
                {diary.length === 0 && <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">No diary entries yet</p>}
                {diary.map((entry) => (
                  <div key={entry._id} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3">
                    <div className="flex items-start justify-between gap-2"><div><p className="text-[13px] font-semibold text-[var(--text-primary)]">{entry.title}</p><p className="text-[11px] text-[var(--text-secondary)]">{dateLabel(entry.date)} · {entry.category}</p></div><button onClick={() => handleDiaryDelete(entry._id)} className="rounded-lg p-1.5 text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"><Trash2 size={13} /></button></div>
                    {entry.description && <p className="mt-2 text-[12px] leading-5 text-[var(--text-secondary)]">{entry.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </Modal>

      <Modal open={promoteOpen} onClose={() => setPromoteOpen(false)} title="Class Promotion / Jump" subtitle={`${student.name} · currently ${student.class} – ${student.section}`} icon={ArrowUpRight} width="max-w-lg">
        <div className="space-y-4">
          <Field label="Action">
            <select value={promoteForm.mode} onChange={(e) => setPromoteForm({ ...promoteForm, mode: e.target.value })} className={inputClass}>
              <option value="Promote">Promote to next class</option>
              <option value="Jump">Jump to specific class</option>
              <option value="Demote">Move to previous class</option>
              <option value="Transfer">Transfer to another class</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target Class" hint="Leave blank to auto-select"><select value={promoteForm.class} onChange={(e) => setPromoteForm({ ...promoteForm, class: e.target.value })} className={inputClass}><option value="">Auto</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            <Field label="Section"><select value={promoteForm.section} onChange={(e) => setPromoteForm({ ...promoteForm, section: e.target.value })} className={inputClass}>{sections.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
          </div>
          <Field label="Note"><input value={promoteForm.note} onChange={(e) => setPromoteForm({ ...promoteForm, note: e.target.value })} className={inputClass} /></Field>
          <div className="flex justify-end gap-3 border-t border-[var(--border-primary)] pt-4">
            <button onClick={() => setPromoteOpen(false)} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
            <button onClick={handlePromote} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50">Update Class</button>
          </div>
        </div>
      </Modal>

      <Modal open={dropOpen} onClose={() => setDropOpen(false)} title="Drop Student" subtitle="Academic and fee history will be preserved" icon={LogOut} width="max-w-lg">
        <div className="space-y-4">
          <div className="rounded-xl bg-[var(--warning-bg)] px-4 py-3 text-[12px] text-[var(--warning-text)]">The student will be marked as Dropped and can rejoin at any time. No records are deleted.</div>
          <Field label="Date"><input type="date" value={dropForm.date} onChange={(e) => setDropForm({ ...dropForm, date: e.target.value })} className={inputClass} /></Field>
          <Field label="Reason"><textarea rows="3" value={dropForm.reason} onChange={(e) => setDropForm({ ...dropForm, reason: e.target.value })} className={`${inputClass} resize-none`} /></Field>
          <div className="flex justify-end gap-3 border-t border-[var(--border-primary)] pt-4">
            <button onClick={() => setDropOpen(false)} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
            <button onClick={handleDrop} disabled={busy} className="rounded-xl bg-gradient-to-r from-[#EF4444] to-[#DC2626] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50">Drop Student</button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          const ok = await run(() => axios.delete(`/api/students/${student._id}`, { headers: authHeaders(), data: { reason: 'Archived from profile' } }), 'Student archived safely');
          if (ok) { setDeleteOpen(false); onClose(); }
        }}
        busy={busy}
        title="Archive this student?"
        message={`"${student.name}" will be moved to the archived list. Fee receipts, diary entries, admission details and academic history will be kept safely and can be restored later.`}
        confirmLabel="Archive Student"
      />
    </>
  );
};

export default StudentProfileModal;
