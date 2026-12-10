import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  UserRound, Pencil, Printer, Trash2, RotateCcw, Phone, Mail, MapPin, Calendar,
  GraduationCap, BookOpen, Wallet, Receipt, FileBarChart, CheckCircle2, Clock, Download,
  Building2, Award, ChevronDown
} from 'lucide-react';
import { Modal, Field, SectionTitle, Pill, InfoRow, inputClass, ConfirmDialog } from './ui';

const TABS = [
  { key: 'overview', label: 'Overview', icon: UserRound },
  { key: 'qualifications', label: 'Qualification', icon: GraduationCap },
  { key: 'assignments', label: 'Assignments', icon: BookOpen },
  { key: 'appraisals', label: 'Appraisals', icon: Award },
  { key: 'salary', label: 'Salary', icon: Wallet },
  { key: 'reports', label: 'Monthly Reports', icon: FileBarChart },
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;
const dateLabel = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB');
};
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const PERIOD_ORDER = ['First Period', 'Second Period', 'Third Period', 'Fourth Period', 'Fifth Period'];
const assignmentClassName = (assignment) => String(assignment?.className || assignment?.class || '').trim();
const assignmentTeacherId = (assignment) => {
  const linkedTeacher = assignment?.teacher;
  if (linkedTeacher && typeof linkedTeacher === 'object') return String(linkedTeacher._id || linkedTeacher.id || '');
  return String(linkedTeacher || '');
};
const assignmentKey = (assignment, index) => assignment._id || assignment.entryId || `${assignment.period || 'period'}-${assignmentClassName(assignment)}-${assignment.section || ''}-${assignment.subject || ''}-${index}`;
const sortScheduleRows = (rows) => [...rows].sort((a, b) => (
  assignmentClassName(a).localeCompare(assignmentClassName(b), undefined, { numeric: true })
  || String(a.section || '').localeCompare(String(b.section || ''), undefined, { numeric: true })
  || (PERIOD_ORDER.indexOf(String(a.period || '')) < 0 ? PERIOD_ORDER.length : PERIOD_ORDER.indexOf(String(a.period || '')))
    - (PERIOD_ORDER.indexOf(String(b.period || '')) < 0 ? PERIOD_ORDER.length : PERIOD_ORDER.indexOf(String(b.period || '')))
  || String(a.subject || '').localeCompare(String(b.subject || ''))
));

const TeacherProfileModal = ({ open, detail, onClose, onRefresh, onEdit, onPrint }) => {
  const [tab, setTab] = useState('overview');
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState('all');
  const [payForm, setPayForm] = useState({ month: MONTHS[new Date().getMonth()], year: new Date().getFullYear(), amount: '', full: true });
  const [reportForm, setReportForm] = useState({ month: MONTHS[new Date().getMonth()], year: new Date().getFullYear() });

  const teacher = detail?.teacher;
  const school = detail?.school || {};
  const salaryHistory = Array.isArray(detail?.salaryHistory) ? detail.salaryHistory : [];
  const teachingAssignments = useMemo(() => (
    Array.isArray(detail?.teachingAssignments) ? detail.teachingAssignments : []
  ), [detail?.teachingAssignments]);
  const appraisals = Array.isArray(detail?.appraisals) ? detail.appraisals : [];
  const report = detail?.monthlyReport || {};
  const totals = report.totals || { totalPaid: 0, totalDue: 0 };
  const teacherAssignments = useMemo(() => {
    if (!teacher?._id) return [];
    return sortScheduleRows(teachingAssignments.filter((assignment) => {
      const linkedId = assignmentTeacherId(assignment);
      return !linkedId || linkedId === String(teacher._id);
    }));
  }, [teachingAssignments, teacher?._id]);
  const availableClasses = useMemo(() => Array.from(new Set(
    teacherAssignments.map(assignmentClassName).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [teacherAssignments]);

  useEffect(() => {
    if (open) {
      setTab('overview');
      setSelectedClass('all');
      setPayForm({ month: MONTHS[new Date().getMonth()], year: new Date().getFullYear(), amount: '', full: true });
      setReportForm({ month: MONTHS[new Date().getMonth()], year: new Date().getFullYear() });
    }
  }, [open, teacher?._id]);

  useEffect(() => {
    if (selectedClass !== 'all' && !availableClasses.includes(selectedClass)) setSelectedClass('all');
  }, [availableClasses, selectedClass]);

  if (!teacher) return null;

  const filteredAssignments = selectedClass === 'all'
    ? teacherAssignments
    : teacherAssignments.filter((assignment) => assignmentClassName(assignment) === selectedClass);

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

  const handlePayment = async () => {
    const amount = payForm.full ? teacher.salary : Number(payForm.amount);
    if (!Number(amount) || Number(amount) <= 0) return toast.error('Enter a valid payment amount');
    const ok = await run(() => axios.post('/api/salaries', {
      teacher: teacher._id,
      month: payForm.month,
      year: payForm.year,
      monthlySalary: teacher.salary,
      paidAmount: Number(amount),
    }, { headers: authHeaders() }), 'Salary payment recorded');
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
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      toast.error('Unable to download document');
    }
  };

  const clearSalary = (salaryId) => run(
    () => axios.put(`/api/salaries/${salaryId}`, { paidAmount: 0 }, { headers: authHeaders() }),
    'Salary record marked as unpaid'
  );

  const statusTone = teacher.isDeleted ? 'neutral' : teacher.status === 'Active' ? 'success' : 'warning';
  const salaryTone = (status) => status === 'Paid' ? 'success' : status === 'Partially Paid' ? 'warning' : 'danger';
  const safeName = String(teacher.name || 'teacher').replace(/\s+/g, '-');

  const footer = (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={onEdit} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
        <Pencil size={14} /> Edit
      </button>
      <button onClick={() => downloadHtml(`/api/teachers/${teacher._id}/profile-print`, `${safeName}-profile.html`)} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
        <Printer size={14} /> Profile
      </button>
      <button onClick={() => downloadHtml(`/api/teachers/${teacher._id}/report?month=${encodeURIComponent(reportForm.month)}&year=${reportForm.year}`, `${safeName}-monthly-report.html`)} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]">
        <FileBarChart size={14} /> Monthly Report
      </button>
      {teacher.isDeleted ? (
        <button onClick={() => run(() => axios.post(`/api/teachers/${teacher._id}/restore`, {}, { headers: authHeaders() }), 'Teacher restored')} disabled={busy} className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-3.5 py-2 text-[12px] font-semibold text-[var(--success-text)] transition hover:opacity-80 disabled:opacity-50">
          <RotateCcw size={14} /> Restore
        </button>
      ) : (
        <button onClick={() => setDeleteOpen(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[var(--danger-bg)] px-3.5 py-2 text-[12px] font-semibold text-[var(--danger-text)] transition hover:opacity-80">
          <Trash2 size={14} /> Archive
        </button>
      )}
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={teacher.name}
        subtitle={`${teacher.teacherId || 'ID pending'} · ${school.schoolName || 'School profile'} · ${teacher.email || teacher.phone || '—'}`}
        icon={UserRound}
        width="max-w-5xl"
        footer={footer}
      >
        <div className="relative mb-5 overflow-hidden rounded-[24px] border border-[var(--border-primary)] bg-gradient-to-br from-[var(--accent-light)] via-[var(--bg-card)] to-[var(--bg-input)] p-4 sm:p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-[var(--accent-light)] blur-2xl" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-visible rounded-[22px] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-[24px] font-bold text-white shadow-[0_8px_22px_rgba(124,58,237,0.28)]">
              <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[22px]">
                {teacher.photo ? <img src={teacher.photo} alt="" className="h-full w-full object-cover" /> : (teacher.name || 'T').split(' ').map((part) => part[0]).slice(0, 2).join('')}
              </span>
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--bg-card-solid)] bg-[var(--success-bg)] text-[var(--success-text)]">
                <CheckCircle2 size={13} />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={statusTone}>{teacher.isDeleted ? 'Archived' : teacher.status || 'Active'}</Pill>
                <Pill tone={salaryTone(teacher.salaryStatus)}>{teacher.salaryStatus || 'Unpaid'}</Pill>
                <Pill tone="neutral"><Calendar size={12} /> Joined {dateLabel(teacher.joiningDate)}</Pill>
                {teacher.teacherId && <Pill tone="brand">{teacher.teacherId}</Pill>}
              </div>
              <h4 className="mt-2 text-[18px] font-bold text-[var(--text-primary)]">{teacher.name}</h4>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1"><Building2 size={13} /> {school.schoolName || 'School not linked'}</span>
                <span className="inline-flex items-center gap-1"><Phone size={13} /> {teacher.phone || '—'}</span>
                <span className="inline-flex items-center gap-1"><Mail size={13} /> {teacher.email || '—'}</span>
                <span className="inline-flex items-center gap-1"><MapPin size={13} /> {teacher.address || '—'}</span>
              </p>
            </div>
            {school.logo && <img src={school.logo} alt="" className="hidden h-16 w-16 shrink-0 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card-solid)] object-contain p-1.5 sm:block" />}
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
            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Employment Details</SectionTitle>
                <InfoRow label="Teacher Name" value={teacher.name} />
                <InfoRow label="Teacher ID" value={teacher.teacherId} />
                <InfoRow label="Employment Status" value={teacher.isDeleted ? 'Archived' : teacher.status} />
                <InfoRow label="Joining Date" value={dateLabel(teacher.joiningDate)} />
                <InfoRow label="Experience" value={teacher.experience} />
                <InfoRow label="School" value={school.schoolName} />
              </div>
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Contact Details</SectionTitle>
                <InfoRow label="Father Name" value={teacher.fatherName} />
                <InfoRow label="Phone" value={teacher.phone} />
                <InfoRow label="Email" value={teacher.email} />
                <InfoRow label="Emergency Contact" value={teacher.emergencyContact} />
                <InfoRow label="Address" value={teacher.address} />
                <InfoRow label="Gender" value={teacher.gender} />
              </div>
            </div>
            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Bank Details</SectionTitle>
                <InfoRow label="Bank Name" value={teacher.salaryDetails?.bankName} />
                <InfoRow label="Account Number" value={teacher.salaryDetails?.accountNumber} />
                <InfoRow label="IFSC Code" value={teacher.salaryDetails?.ifsc} />
                <InfoRow label="Branch Code" value={teacher.salaryDetails?.branchCode} />
                <InfoRow label="Salary Due Day" value={teacher.salaryDueDay || school.salaryConfig?.dueDay} />
                <InfoRow label="Payment Method" value={teacher.salaryDetails?.paymentMethod} />
              </div>
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Salary Summary</SectionTitle>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div><p className="text-[16px] font-bold text-[var(--text-primary)]">{money(teacher.salary)}</p><p className="text-[11px] text-[var(--text-secondary)]">Monthly</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--success-text)]">{money(totals.totalPaid)}</p><p className="text-[11px] text-[var(--text-secondary)]">Paid</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--danger-text)]">{money(totals.totalDue)}</p><p className="text-[11px] text-[var(--text-secondary)]">Due</p></div>
                </div>
                <p className="mt-3 rounded-lg bg-[var(--bg-card)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                  Current month: <strong className="text-[var(--text-primary)]">{detail?.currentMonthStatus?.paymentStatus || 'Unpaid'}</strong> · {salaryHistory.length} salary record(s)
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
                <SectionTitle>Activity Timeline</SectionTitle>
                <div className="max-h-44 space-y-2 overflow-y-auto text-[12px]">
                  {[...(teacher.assignmentHistory || []), ...(teacher.statusHistory || [])]
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .slice(0, 8)
                    .map((entry) => (
                      <div key={entry.entryId || entry.date} className="flex items-start gap-2 rounded-lg bg-[var(--bg-card)] px-3 py-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                        <div>
                          <p className="font-semibold text-[var(--text-primary)]">{entry.action || 'Assignments updated'}</p>
                          <p className="text-[11px] text-[var(--text-secondary)]">{dateLabel(entry.date)} {entry.note || entry.reason || ''}</p>
                        </div>
                      </div>
                    ))}
                  {!(teacher.assignmentHistory || []).length && !(teacher.statusHistory || []).length && <p className="py-3 text-center text-[var(--text-muted)]">No activity recorded yet</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'qualifications' && (
          <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
            <SectionTitle>Educational Qualification</SectionTitle>
            {!teacher.qualifications?.length ? (
              <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">No qualification records yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-[12px]">
                  <thead><tr className="border-b border-[var(--border-primary)] text-[var(--text-secondary)]"><th className="px-3 py-2 text-left">Degree</th><th className="px-3 py-2 text-left">Institute</th><th className="px-3 py-2 text-left">Year</th><th className="px-3 py-2 text-left">Result</th><th className="px-3 py-2 text-left">Notes</th></tr></thead>
                  <tbody>
                    {teacher.qualifications.map((row) => (
                      <tr key={row.entryId || row.degree} className="border-b border-[var(--border-primary)]/60">
                        <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">{row.degree || '—'}</td>
                        <td className="px-3 py-2 text-[var(--text-primary)]">{row.institute || '—'}</td>
                        <td className="px-3 py-2 text-[var(--text-primary)]">{row.year || '—'}</td>
                        <td className="px-3 py-2 text-[var(--text-primary)]">{row.result || '—'}</td>
                        <td className="px-3 py-2 text-[var(--text-secondary)]">{row.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-4 rounded-xl bg-[var(--bg-card)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">Experience: <strong className="text-[var(--text-primary)]">{teacher.experience || 'Not specified'}</strong></div>
          </div>
        )}

        {tab === 'assignments' && (
          <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
            <SectionTitle>Assignment History</SectionTitle>
            <div className="max-h-56 space-y-2 overflow-y-auto text-[12px]">
              {(teacher.assignmentHistory || []).map((entry) => (
                <div key={entry.entryId || entry.date} className="rounded-lg bg-[var(--bg-card)] px-3 py-2">
                  <p className="font-semibold text-[var(--text-primary)]">{dateLabel(entry.date)}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">Subjects: {(entry.subjects || []).join(', ') || '—'} · Classes: {(entry.classes || []).join(', ') || '—'}</p>
                </div>
              ))}
              {!teacher.assignmentHistory?.length && <p className="py-3 text-center text-[var(--text-muted)]">No assignment changes recorded</p>}
            </div>
          </div>
        )}

        {tab === 'appraisals' && (
          <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
            <SectionTitle>Appraisal History</SectionTitle>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {!appraisals.length ? (
                <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">No appraisal history recorded yet</p>
              ) : (
                appraisals.map((entry) => (
                  <div key={entry._id || `${entry.evaluationDate || entry.date}-${entry.period || ''}`} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-semibold text-[var(--text-primary)]">{dateLabel(entry.evaluationDate || entry.date)}</p>
                        <p className="text-[11px] text-[var(--text-secondary)]">{entry.period || entry.evaluationType || 'Appraisal'}{entry.evaluatorName ? ` · ${entry.evaluatorName}` : ''}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill tone="brand">Score {entry.score ?? '—'} / {entry.percentage ?? '—'}%</Pill>
                        <Pill tone="success">{entry.grade || 'No grade'}</Pill>
                      </div>
                    </div>
                    <p className="mt-2 text-[12px] leading-5 text-[var(--text-secondary)]">{entry.remarks || 'No remarks recorded'}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'salary' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4 lg:grid-cols-[1fr_1.3fr]">
              <div>
                <SectionTitle>Record Salary Payment</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Month"><select value={payForm.month} onChange={(event) => setPayForm({ ...payForm, month: event.target.value })} className={inputClass}>{MONTHS.map((month) => <option key={month}>{month}</option>)}</select></Field>
                  <Field label="Year"><input type="number" value={payForm.year} onChange={(event) => setPayForm({ ...payForm, year: Number(event.target.value) })} className={inputClass} /></Field>
                </div>
                <label className="mt-3 flex items-center gap-2 text-[12px] text-[var(--text-primary)]">
                  <input type="checkbox" checked={payForm.full} onChange={(event) => setPayForm({ ...payForm, full: event.target.checked })} className="accent-[var(--accent)]" />
                  Full salary ({money(teacher.salary)})
                </label>
                {!payForm.full && <div className="mt-2"><Field label="Amount (PKR)"><input type="number" min="0" value={payForm.amount} onChange={(event) => setPayForm({ ...payForm, amount: event.target.value })} className={inputClass} /></Field></div>}
                <button onClick={handlePayment} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
                  <Wallet size={14} /> Submit Payment
                </button>
              </div>
              <div>
                <SectionTitle>Salary Details</SectionTitle>
                <InfoRow label="Monthly Salary" value={money(teacher.salary)} />
                <InfoRow label="Allowances" value={money(teacher.salaryDetails?.allowances)} />
                <InfoRow label="Bank" value={teacher.salaryDetails?.bankName} />
                <InfoRow label="Account Number" value={teacher.salaryDetails?.accountNumber} />
                <InfoRow label="IFSC Code" value={teacher.salaryDetails?.ifsc} />
                <InfoRow label="Branch Code" value={teacher.salaryDetails?.branchCode} />
                <InfoRow label="Salary Due Day" value={teacher.salaryDueDay || school.salaryConfig?.dueDay} />
                <InfoRow label="Payment Method" value={teacher.salaryDetails?.paymentMethod} />
                <InfoRow label="Notes" value={teacher.salaryDetails?.notes} />
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Salary Payment Record</SectionTitle>
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {!salaryHistory.length && <p className="py-5 text-center text-[12px] text-[var(--text-muted)]">No salary records yet</p>}
                {salaryHistory.map((salary) => (
                  <div key={salary._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2.5 text-[12px]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{salary.month} {salary.year}</span>
                      <Pill tone={salaryTone(salary.paymentStatus)}>{salary.paymentStatus}</Pill>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[var(--text-secondary)]">Paid {money(salary.paidAmount)}</span>
                      {salary.remainingAmount > 0 && <span className="text-[var(--danger-text)]">{money(salary.remainingAmount)} due</span>}
                      {salary.receiptNumber && <span className="text-[var(--text-muted)]">#{String(salary.receiptNumber).slice(0, 8)}</span>}
                      {salary.paymentStatus === 'Paid' && (
                        <button onClick={() => downloadHtml(`/api/fees/salary/receipt/month/${salary._id}`, `salary-receipt-${salary.receiptNumber || salary._id}.html`)} className="rounded-lg bg-[var(--accent-light)] p-1.5 text-[var(--accent)]" title="Download receipt"><Receipt size={14} /></button>
                      )}
                      {salary.paidAmount > 0 && (
                        <button onClick={() => clearSalary(salary._id)} disabled={busy} className="rounded-lg bg-[var(--danger-bg)] p-1.5 text-[var(--danger-text)]" title="Mark unpaid"><RotateCcw size={14} /></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => downloadHtml(`/api/fees/salary/receipt/${teacher._id}`, `${safeName}-salary-statement.html`)} className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--accent)]">
                <Download size={13} /> Download complete salary statement
              </button>
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4 sm:grid-cols-[1fr_1.2fr]">
              <div>
                <SectionTitle>Generate Monthly Report</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Month"><select value={reportForm.month} onChange={(event) => setReportForm({ ...reportForm, month: event.target.value })} className={inputClass}>{MONTHS.map((month) => <option key={month}>{month}</option>)}</select></Field>
                  <Field label="Year"><input type="number" value={reportForm.year} onChange={(event) => setReportForm({ ...reportForm, year: Number(event.target.value) })} className={inputClass} /></Field>
                </div>
                <button onClick={() => downloadHtml(`/api/teachers/${teacher._id}/report?month=${encodeURIComponent(reportForm.month)}&year=${reportForm.year}`, `${safeName}-${reportForm.month}-${reportForm.year}.html`)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90">
                  <FileBarChart size={14} /> Print Monthly Report
                </button>
              </div>
              <div>
                <SectionTitle>Report Summary</SectionTitle>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div><p className="text-[16px] font-bold text-[var(--text-primary)]">{money(totals.totalMonthlySalary)}</p><p className="text-[11px] text-[var(--text-secondary)]">Recorded Salary</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--success-text)]">{money(totals.totalPaid)}</p><p className="text-[11px] text-[var(--text-secondary)]">Total Paid</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--danger-text)]">{money(totals.totalDue)}</p><p className="text-[11px] text-[var(--text-secondary)]">Total Due</p></div>
                  <div><p className="text-[16px] font-bold text-[var(--accent)]">{salaryHistory.length}</p><p className="text-[11px] text-[var(--text-secondary)]">Months Recorded</p></div>
                </div>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  {totals.totalDue > 0 ? <Clock size={12} /> : <CheckCircle2 size={12} />}
                  {totals.totalDue > 0 ? 'Outstanding salary dues exist' : 'All recorded salaries are clear'}
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-4">
              <SectionTitle>Monthly Salary Breakdown</SectionTitle>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {!salaryHistory.length && <p className="py-5 text-center text-[12px] text-[var(--text-muted)]">No monthly records available</p>}
                {salaryHistory.map((salary) => (
                  <div key={salary._id} className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] sm:grid-cols-5">
                    <span className="font-semibold text-[var(--text-primary)]">{salary.month} {salary.year}</span>
                    <span className="text-[var(--text-secondary)]">{money(salary.monthlySalary)}</span>
                    <span className="text-[var(--success-text)]">Paid {money(salary.paidAmount)}</span>
                    <span className={salary.remainingAmount > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--text-secondary)]'}>Due {money(salary.remainingAmount)}</span>
                    <Pill tone={salaryTone(salary.paymentStatus)}>{salary.paymentStatus}</Pill>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 overflow-hidden rounded-[22px] border border-[var(--accent-border)] bg-gradient-to-br from-[var(--accent-light)]/60 via-[var(--bg-card)] to-[var(--bg-card-solid)] shadow-[var(--glass-shadow)]">
          <div className="flex flex-col gap-4 border-b border-[var(--accent-border)] bg-gradient-to-r from-[var(--accent-light)] to-[var(--bg-card-solid)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-white shadow-[0_8px_20px_rgba(124,58,237,0.24)]">
                <GraduationCap size={20} />
              </span>
              <div>
                <h4 className="text-[16px] font-bold text-[var(--text-primary)]">Teaching Schedule</h4>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Assigned Classes &amp; Subjects</p>
              </div>
            </div>
            <label className="relative block w-full sm:w-56">
              <span className="sr-only">Filter teaching schedule by class</span>
              <select
                value={selectedClass}
                onChange={(event) => setSelectedClass(event.target.value)}
                aria-label="Filter teaching schedule by class"
                className="w-full appearance-none rounded-xl border border-[var(--accent-border)] bg-[var(--bg-card-solid)] py-2.5 pl-3.5 pr-10 text-[12px] font-semibold text-[var(--text-primary)] outline-none transition duration-200 hover:border-[var(--accent)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]"
              >
                <option value="all">All Classes</option>
                {availableClasses.map((className) => (
                  <option key={className} value={className}>{className}</option>
                ))}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)]" />
            </label>
          </div>
          <div className="p-4 sm:p-5">
            {!filteredAssignments.length ? (
              <div className="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[var(--accent-border)] bg-[var(--bg-card-solid)]/70 px-4 py-12 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-light)] text-[var(--accent)]">
                  <BookOpen size={22} />
                </span>
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">No teaching assignments have been added yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[18px] border border-[var(--border-primary)] bg-[var(--bg-card-solid)]/80">
                <table className="w-full min-w-[560px] text-left text-[12px]">
                  <thead className="bg-[var(--accent-light)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="w-14 px-4 py-3 font-bold">#</th>
                      <th className="px-4 py-3 font-bold">Class</th>
                      <th className="px-4 py-3 font-bold">Section</th>
                      <th className="px-4 py-3 font-bold">Subject</th>
                      <th className="px-4 py-3 font-bold">Period</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssignments.map((assignment, index) => (
                      <tr key={assignmentKey(assignment, index)} className="border-t border-[var(--border-primary)]/70 transition hover:bg-[var(--accent-light)]/40">
                        <td className="px-4 py-3 font-semibold text-[var(--text-muted)]">{index + 1}</td>
                        <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{assignmentClassName(assignment) || '—'}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{assignment.section || '—'}</td>
                        <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{assignment.subject || '—'}</td>
                        <td className="px-4 py-3"><Pill tone="brand">{assignment.period || 'Period not set'}</Pill></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          const ok = await run(() => axios.delete(`/api/teachers/${teacher._id}`, { headers: authHeaders(), data: { reason: 'Archived from teacher profile' } }), 'Teacher archived safely');
          if (ok) { setDeleteOpen(false); onClose(); }
        }}
        busy={busy}
        title="Archive this teacher?"
        message={`"${teacher.name}" will be moved to the archived list. Salary payment records, receipts and profile history are preserved and can be restored later.`}
        confirmLabel="Archive Teacher"
      />
    </>
  );
};

export default TeacherProfileModal;
