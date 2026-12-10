import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/DashboardLayout';
import TeacherProfileModal from '../components/teachers/TeacherProfileModal';
import { EmptyState, Field, Modal, Pill, StatCard, inputClass } from '../components/teachers/ui';
import {
  Search, Eye, Wallet, Download, Printer, FileBarChart, X,
  Phone, Mail, GraduationCap, BookOpen, UserRound, CheckCircle2, AlertCircle, ChevronDown
} from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;
const dateLabel = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB');
};
const safeName = (value) => String(value || 'teacher').replace(/\s+/g, '-');
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const PERIOD_ORDER = ['First Period', 'Second Period', 'Third Period', 'Fourth Period', 'Fifth Period'];
const assignmentClassName = (assignment) => String(assignment?.className || assignment?.class || '').trim();
const assignmentTeacherId = (assignment) => String(assignment?.teacher?._id || assignment?.teacher || '');
const sortScheduleRows = (rows) => [...rows].sort((a, b) => (
  assignmentClassName(a).localeCompare(assignmentClassName(b), undefined, { numeric: true })
  || String(a.section || '').localeCompare(String(b.section || ''), undefined, { numeric: true })
  || (PERIOD_ORDER.indexOf(String(a.period || '')) < 0 ? PERIOD_ORDER.length : PERIOD_ORDER.indexOf(String(a.period || '')))
    - (PERIOD_ORDER.indexOf(String(b.period || '')) < 0 ? PERIOD_ORDER.length : PERIOD_ORDER.indexOf(String(b.period || '')))
  || String(a.subject || '').localeCompare(String(b.subject || ''))
));

const TeachingScheduleSection = ({ assignments }) => {
  const [selectedClass, setSelectedClass] = useState('all');
  const rows = useMemo(() => sortScheduleRows(assignments), [assignments]);
  const classOptions = useMemo(() => Array.from(new Set(
    rows.map(assignmentClassName).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [rows]);
  const visibleRows = selectedClass === 'all'
    ? rows
    : rows.filter((assignment) => assignmentClassName(assignment) === selectedClass);

  useEffect(() => {
    if (selectedClass !== 'all' && !classOptions.includes(selectedClass)) setSelectedClass('all');
  }, [classOptions, selectedClass]);

  return (
    <div className="mt-5 overflow-hidden rounded-[20px] border border-[var(--accent-border)] bg-gradient-to-br from-[var(--accent-light)]/55 via-white to-[var(--bg-card)] shadow-[0_8px_22px_rgba(124,58,237,0.10)]">
      <div className="flex flex-col gap-3 border-b border-[var(--accent-border)] bg-gradient-to-r from-[var(--accent-light)] to-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-white shadow-[0_6px_16px_rgba(124,58,237,0.24)]">
            <GraduationCap size={18} />
          </span>
          <div>
            <h4 className="text-[14px] font-bold text-[#1E1B4B]">Teaching Schedule</h4>
            <p className="text-[10px] font-medium text-[#6B7280]">Assigned Classes &amp; Subjects</p>
          </div>
        </div>
        <label className="relative block sm:w-[160px]">
          <span className="sr-only">Filter teaching schedule by class</span>
          <select
            value={selectedClass}
            onChange={(event) => setSelectedClass(event.target.value)}
            aria-label="Filter teaching schedule by class"
            className="w-full appearance-none rounded-xl border border-[var(--accent-border)] bg-white py-2 pl-3 pr-9 text-[11px] font-semibold text-[#4C1D95] outline-none transition duration-200 hover:border-[var(--accent)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]"
          >
            <option value="all">All Classes</option>
            {classOptions.map((className) => (
              <option key={className} value={className}>{className}</option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--accent)]" />
        </label>
      </div>
      <div className="p-3">
        {!visibleRows.length ? (
          <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--accent-border)] bg-white/80 px-3 py-8 text-center">
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-light)] text-[var(--accent)]">
              <BookOpen size={18} />
            </span>
            <p className="text-[11px] font-semibold text-[#4C1D95]">No teaching assignments have been added yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[14px] border border-[var(--border-primary)] bg-white/85">
            <table className="w-full min-w-[430px] text-left text-[10px]">
              <thead className="bg-[var(--accent-light)] text-[#6B7280]">
                <tr>
                  <th className="w-9 px-2.5 py-2 font-bold">#</th>
                  <th className="px-2.5 py-2 font-bold">Class</th>
                  <th className="px-2.5 py-2 font-bold">Section</th>
                  <th className="px-2.5 py-2 font-bold">Subject</th>
                  <th className="px-2.5 py-2 font-bold">Period</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((assignment, index) => (
                  <tr key={assignment._id || `${assignment.period || 'period'}-${assignmentClassName(assignment)}-${assignment.section || ''}-${assignment.subject || ''}-${index}`} className="border-t border-[var(--border-primary)]/70 transition hover:bg-[var(--accent-light)]/45">
                    <td className="px-2.5 py-2 font-semibold text-[var(--text-muted)]">{index + 1}</td>
                    <td className="px-2.5 py-2 font-semibold text-[#1E1B4B]">{assignmentClassName(assignment) || '—'}</td>
                    <td className="px-2.5 py-2 text-[#6B7280]">{assignment.section || '—'}</td>
                    <td className="px-2.5 py-2 font-semibold text-[#1E1B4B]">{assignment.subject || '—'}</td>
                    <td className="px-2.5 py-2"><Pill tone="brand">{assignment.period || 'Period not set'}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const TeacherProfiles = () => {
  const [searchParams] = useSearchParams();
  const [teachers, setTeachers] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [timetableAssignments, setTimetableAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [payment, setPayment] = useState(null);
  const [payForm, setPayForm] = useState({ month: '', year: 0, amount: '', due: 0, monthlySalary: 0 });
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [teacherRes, salaryRes, timetableRes] = await Promise.all([
        axios.get('/api/teachers', { headers: authHeaders(), params: { page, limit: 25 } }),
        axios.get('/api/salaries', { headers: authHeaders() }),
        axios.get('/api/timetable', { headers: authHeaders() }).catch(() => ({ data: [] })),
      ]);
      setTeachers(teacherRes.data || []);
      setTotalPages(Number(teacherRes.headers['x-total-pages']) || 1);
      setSalaries(salaryRes.data || []);
      setTimetableAssignments(Array.isArray(timetableRes?.data) ? timetableRes.data : []);
    } catch (error) {
      console.error('Failed to load teacher profiles:', error);
      toast.error('Unable to load teacher profiles');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const salaryMap = useMemo(() => {
    const map = {};
    salaries.forEach((salary) => {
      const key = String(salary.teacher?._id || salary.teacher || '');
      if (!map[key]) map[key] = [];
      map[key].push(salary);
    });
    return map;
  }, [salaries]);

  const timetableByTeacher = useMemo(() => {
    const map = {};
    timetableAssignments.forEach((assignment) => {
      const teacherId = assignmentTeacherId(assignment);
      if (!teacherId) return;
      if (!map[teacherId]) map[teacherId] = [];
      map[teacherId].push(assignment);
    });
    return map;
  }, [timetableAssignments]);

  const info = (teacher) => {
    const history = salaryMap[String(teacher._id)] || [];
    const now = new Date();
    const currentMonth = MONTHS[now.getMonth()];
    const currentYear = now.getFullYear();
    const current = history.find((salary) => salary.month === currentMonth && salary.year === currentYear);
    return {
      history,
      due: history.reduce((sum, salary) => sum + (Number(salary.remainingAmount) || 0), 0),
      paid: history.reduce((sum, salary) => sum + (Number(salary.paidAmount) || 0), 0),
      current,
      unpaid: history.filter((salary) => Number(salary.remainingAmount) > 0),
    };
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return teachers.filter((teacher) => {
      const matchesSearch = !term || [
        teacher.name, teacher.phone, teacher.email, teacher.teacherId,
        ...(teacher.assignedSubjects?.length ? teacher.assignedSubjects : teacher.subjects || []),
        ...(teacher.assignedClasses || []),
      ].some((value) => String(value || '').toLowerCase().includes(term));
      const hasDue = info(teacher).due > 0;
      return matchesSearch && (!statusFilter || (statusFilter === 'due' ? hasDue : !hasDue));
    });
  }, [teachers, search, statusFilter, salaryMap]);

  const totals = useMemo(() => teachers.reduce((acc, teacher) => {
    const summary = info(teacher);
    return { teachers: acc.teachers + 1, paid: acc.paid + summary.paid, due: acc.due + summary.due, withDues: acc.withDues + (summary.due > 0 ? 1 : 0) };
  }, { teachers: 0, paid: 0, due: 0, withDues: 0 }), [teachers, salaryMap]);

  const openProfile = async (teacher) => {
    try {
      setBusy(true);
      const response = await axios.get(`/api/teachers/${teacher._id}`, { headers: authHeaders() });
      setDetail(response.data);
      setDetailOpen(true);
    } catch (error) {
      toast.error('Unable to open teacher profile');
    } finally {
      setBusy(false);
    }
  };

  const refreshProfile = async () => {
    if (!detail?.teacher?._id) return;
    const response = await axios.get(`/api/teachers/${detail.teacher._id}`, { headers: authHeaders() });
    setDetail(response.data);
    await fetchAll();
  };

  const openPayment = (teacher) => {
    const now = new Date();
    const month = MONTHS[now.getMonth()];
    const year = now.getFullYear();
    const current = info(teacher).current;
    const monthlySalary = Number(current?.monthlySalary || teacher.salary) || 0;
    const due = Number(current?.remainingAmount ?? monthlySalary) || 0;
    setPayment(teacher);
    setPayForm({ month: current?.month || month, year: current?.year || year, amount: String(due), due, monthlySalary });
  };

  const submitPayment = async () => {
    if (!payment) return;
    const amount = Number(payForm.amount);
    if (!amount || amount <= 0 || amount > payForm.due) {
      toast.error(`Enter an amount between 1 and ${money(payForm.due)}`);
      return;
    }
    setBusy(true);
    try {
      await axios.post('/api/salaries', {
        teacher: payment._id,
        month: payForm.month,
        year: payForm.year,
        monthlySalary: payForm.monthlySalary,
        paidAmount: amount,
      }, { headers: authHeaders() });
      toast.success('Salary payment recorded');
      setPayment(null);
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to record payment');
    } finally {
      setBusy(false);
    }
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

  const statCards = [
    { label: 'Total Teachers', value: totals.teachers, icon: UserRound, tone: 'text-[var(--accent)]' },
    { label: 'Teachers With Dues', value: totals.withDues, icon: AlertCircle, tone: 'text-[var(--danger-text)]' },
    { label: 'Total Paid', value: money(totals.paid), icon: CheckCircle2, tone: 'text-[var(--success-text)]' },
    { label: 'Total Due', value: money(totals.due), icon: Wallet, tone: 'text-[var(--danger-text)]' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-[24px] border border-white/60 bg-white/40 p-5 shadow-[0_8px_24px_rgba(124,58,237,0.12)] backdrop-blur-xl sm:p-7">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[55%] min-w-[260px] opacity-70">
            <div className="absolute inset-0 bg-gradient-to-l from-[#DDD6FE]/60 via-[#FBCFE8]/30 to-transparent" />
            <div className="absolute right-10 top-7 h-24 w-40 rounded-2xl bg-[#C4B5FD]/50" />
            <div className="absolute right-28 top-14 h-16 w-24 rounded-xl bg-[#FBCFE8]/60" />
          </div>
          <div className="relative flex items-center gap-4">
            <div className="flex h-[70px] w-[70px] items-center justify-center rounded-[22px] border border-white/70 bg-white/60 text-[#6D28D9] shadow-[0_8px_20px_rgba(124,58,237,0.15)] backdrop-blur-md">
              <UserRound size={34} strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="text-[28px] font-bold leading-tight text-[#1E1B4B]">Teacher Profiles</h1>
              <p className="mt-1 text-[14px] font-medium text-[#6B7280]">Quick salary view, payment records, reports and printable profiles</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {statCards.map((card) => <StatCard key={card.label} {...card} />)}
        </div>

        <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search teacher, phone, ID, subject or class..." className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2.5 pl-10 pr-4 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
            </div>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="min-w-[160px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">All Salary Status</option>
              <option value="due">Has Pending Dues</option>
              <option value="clear">Salary Clear</option>
            </select>
            {(search || statusFilter) && (
              <button onClick={() => { setSearch(''); setStatusFilter(''); }} className="inline-flex items-center justify-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--danger-text)]"><X size={14} /> Clear</button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] py-14 text-center text-[13px] text-[var(--text-secondary)]">Loading teacher profiles...</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={UserRound} title="No teacher profiles found" message="Try a different search or clear the salary status filter." />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((teacher) => {
              const summary = info(teacher);
              const subjects = teacher.assignedSubjects?.length ? teacher.assignedSubjects : teacher.subjects || [];
              const tone = summary.due > 0 ? 'danger' : 'success';
              return (
                <div key={teacher._id} className={`flex flex-col rounded-[22px] border bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)] transition hover:-translate-y-0.5 ${tone === 'danger' ? 'border-[var(--danger-border)]' : 'border-[var(--success-border)]'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-[16px] font-bold text-white shadow-[0_8px_18px_rgba(124,58,237,0.22)]">
                        {teacher.photo ? <img src={teacher.photo} alt="" className="h-full w-full object-cover" /> : (teacher.name || 'T').split(' ').map((part) => part[0]).slice(0, 2).join('')}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-[16px] font-bold text-[var(--text-primary)]">{teacher.name}</h3>
                        <p className="text-[11px] text-[var(--text-secondary)]">{teacher.teacherId || 'ID pending'} · Joined {dateLabel(teacher.joiningDate)}</p>
                      </div>
                    </div>
                    <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${tone === 'danger' ? 'bg-[var(--danger-text)] shadow-lg shadow-[var(--danger-text)]/40' : 'bg-[var(--success-text)] shadow-lg shadow-[var(--success-text)]/40'}`} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Pill tone={teacher.salaryStatus === 'Paid' ? 'success' : teacher.salaryStatus === 'Partially Paid' ? 'warning' : 'danger'}>{teacher.salaryStatus || 'Unpaid'}</Pill>
                    {teacher.qualifications?.[0]?.degree && <Pill tone="brand">{teacher.qualifications[0].degree}</Pill>}
                    {teacher.experience && <Pill tone="neutral">{teacher.experience}</Pill>}
                  </div>

                  <div className="mt-4 space-y-2 text-[12px]">
                    <p className="flex items-center gap-2 text-[var(--text-secondary)]"><Phone size={13} className="text-[var(--accent)]" /> {teacher.phone || '—'}</p>
                    <p className="flex items-center gap-2 text-[var(--text-secondary)]"><Mail size={13} className="text-[var(--accent)]" /> {teacher.email || '—'}</p>
                    <p className="flex items-start gap-2 text-[var(--text-secondary)]"><GraduationCap size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" /> <span className="line-clamp-1">{subjects.join(', ') || 'No subjects assigned'}</span></p>
                    <p className="flex items-start gap-2 text-[var(--text-secondary)]"><BookOpen size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" /> <span className="line-clamp-1">{(teacher.assignedClasses || []).join(', ') || 'No classes assigned'}</span></p>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-3 text-center">
                    <div><p className="text-[13px] font-bold text-[var(--text-primary)]">{money(teacher.salary)}</p><p className="text-[10px] text-[var(--text-secondary)]">Monthly</p></div>
                    <div><p className="text-[13px] font-bold text-[var(--success-text)]">{money(summary.paid)}</p><p className="text-[10px] text-[var(--text-secondary)]">Paid</p></div>
                    <div><p className={`text-[13px] font-bold ${summary.due > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--success-text)]'}`}>{money(summary.due)}</p><p className="text-[10px] text-[var(--text-secondary)]">Due</p></div>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--bg-input)] px-3 py-2 text-[11px]">
                    <span className="text-[var(--text-secondary)]">Current month</span>
                    <span className={`font-semibold ${summary.current?.paymentStatus === 'Paid' ? 'text-[var(--success-text)]' : 'text-[var(--danger-text)]'}`}>{summary.current?.paymentStatus || 'Unpaid'}</span>
                  </div>
                  {summary.unpaid.length > 0 && (
                    <div className="mt-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[11px] text-[var(--danger-text)]">
                      {summary.unpaid.length} unpaid month{summary.unpaid.length > 1 ? 's' : ''}: {summary.unpaid.slice(0, 3).map((salary) => `${salary.month} ${salary.year}`).join(', ')}{summary.unpaid.length > 3 ? ` +${summary.unpaid.length - 3}` : ''}
                    </div>
                  )}

                  <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                    <button onClick={() => openProfile(teacher)} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Eye size={14} /> Profile</button>
                    <button onClick={() => openPayment(teacher)} disabled={summary.due <= 0} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-3 py-2.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"><Wallet size={14} /> Pay Salary</button>
                    <button onClick={() => downloadHtml(`/api/fees/salary/receipt/${teacher._id}`, `${safeName(teacher.name)}-salary-statement.html`)} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><Download size={14} /> Statement</button>
                    <button onClick={() => downloadHtml(`/api/teachers/${teacher._id}/report`, `${safeName(teacher.name)}-monthly-report.html`)} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><FileBarChart size={14} /> Monthly Report</button>
                    <button onClick={() => downloadHtml(`/api/teachers/${teacher._id}/profile-print`, `${safeName(teacher.name)}-profile.html`)} className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><Printer size={14} /> Print Profile</button>
                  </div>

                  <TeachingScheduleSection assignments={timetableByTeacher[String(teacher._id)] || []} />
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border border-[var(--border-primary)] bg-[var(--bg-card)] px-4 py-2 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-40">Previous</button>
            <span className="text-[11px] text-[var(--text-secondary)]">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="rounded-full border border-[var(--border-primary)] bg-[var(--bg-card)] px-4 py-2 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-40">Next</button>
          </div>
        )}
      </div>

      <TeacherProfileModal
        open={detailOpen}
        detail={detail}
        onClose={() => { setDetailOpen(false); setDetail(null); }}
        onRefresh={refreshProfile}
        onEdit={() => setDetailOpen(false)}
      />

      <Modal
        open={Boolean(payment)}
        onClose={() => setPayment(null)}
        title="Record Salary Payment"
        subtitle={`${payment?.name || ''} · ${payForm.month} ${payForm.year}`}
        icon={Wallet}
        width="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-4 text-[12px]">
            <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Monthly salary</span><span className="font-semibold text-[var(--text-primary)]">{money(payForm.monthlySalary)}</span></div>
            <div className="mt-1 flex justify-between"><span className="text-[var(--text-secondary)]">Pending amount</span><span className="font-semibold text-[var(--danger-text)]">{money(payForm.due)}</span></div>
          </div>
          <Field label={`Payment Amount (PKR) · Max ${money(payForm.due)}`}>
            <input type="number" min="1" max={payForm.due} value={payForm.amount} onChange={(event) => setPayForm({ ...payForm, amount: event.target.value })} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-3">
            <button onClick={() => setPayment(null)} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
            <button onClick={submitPayment} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50">{busy ? 'Saving...' : 'Record Payment'}</button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
};

export default TeacherProfiles;
