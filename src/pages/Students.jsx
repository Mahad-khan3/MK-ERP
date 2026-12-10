import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/DashboardLayout';
import StudentFormModal from '../components/students/StudentFormModal';
import StudentProfileModal from '../components/students/StudentProfileModal';
import RegistrationDesk from '../components/students/RegistrationDesk';
import { ConfirmDialog, Pill } from '../components/students/ui';
import {
  Plus, Search, Eye, Pencil, Printer, Trash2, RotateCcw, LogOut, LogIn,
  Users, UserCheck, UserX, Wallet, X, FileText, GraduationCap, ShieldCheck
} from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;
const PAGE_SIZE = 25;

const Pagination = ({ page, totalPages, onChange }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-lg border border-[var(--border-primary)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] disabled:opacity-40">Previous</button>
      <span className="text-[11px] text-[var(--text-secondary)]">Page {page} of {totalPages}</span>
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="rounded-lg border border-[var(--border-primary)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] disabled:opacity-40">Next</button>
    </div>
  );
};

const Students = () => {
  const [searchParams] = useSearchParams();
  const [students, setStudents] = useState([]);
  const [archived, setArchived] = useState([]);
  const [fees, setFees] = useState([]);
  const [meta, setMeta] = useState({ classes: [], sections: [], sectionsByClass: {} });
  const [stats, setStats] = useState({ total: 0, active: 0, dropped: 0, archived: 0, newThisMonth: 0 });
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [filters, setFilters] = useState({ class: '', section: '', gender: '', status: '' });
  const [tab, setTab] = useState('students');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [archivedPage, setArchivedPage] = useState(1);
  const [archivedTotalPages, setArchivedTotalPages] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchFees = useCallback(async () => {
    const now = new Date();
    const res = await axios.get('/api/fees', {
      headers: authHeaders(),
      params: { month: MONTHS[now.getMonth()], year: now.getFullYear() },
    });
    setFees(res.data || []);
  }, []);

  const fetchStudentMeta = useCallback(async () => {
    const res = await axios.get('/api/students/meta', { headers: authHeaders() });
    setMeta(res.data || { classes: [], sections: [], sectionsByClass: {} });
  }, []);

  const fetchStats = useCallback(async () => {
    const res = await axios.get('/api/students/stats', { headers: authHeaders() });
    setStats(res.data || {});
  }, []);

  const fetchMeta = useCallback(async () => {
    try {
      await Promise.all([fetchFees(), fetchStudentMeta(), fetchStats()]);
    } catch (error) {
      console.error('Failed to load student module metadata:', error);
      toast.error('Unable to load student records');
    }
  }, [fetchFees, fetchStudentMeta, fetchStats]);

  const fetchIdPreview = useCallback(async (params) => {
    const res = await axios.get('/api/students/meta', { headers: authHeaders(), params });
    return res.data || {};
  }, []);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/students', {
        headers: authHeaders(),
        params: { page, limit: PAGE_SIZE, search: debouncedSearch },
      });
      setStudents(res.data || []);
      setTotalPages(Number(res.headers['x-total-pages']) || 1);
    } catch (error) {
      console.error('Failed to load students:', error);
      toast.error('Unable to load student records');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  const fetchArchived = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/students', {
        headers: authHeaders(),
        params: { archived: 'true', page: archivedPage, limit: PAGE_SIZE },
      });
      setArchived(res.data || []);
      setArchivedTotalPages(Number(res.headers['x-total-pages']) || 1);
    } catch (error) {
      console.error('Failed to load archived students:', error);
      toast.error('Unable to load archived students');
    } finally {
      setLoading(false);
    }
  }, [archivedPage]);

  useEffect(() => { fetchMeta(); }, [fetchMeta]);
  useEffect(() => { fetchStudents(); }, [fetchStudents]);
  useEffect(() => { if (tab === 'archived') fetchArchived(); }, [tab, fetchArchived]);

  const fetchAll = useCallback(async () => {
    await Promise.all([
      fetchMeta(),
      fetchStudents(),
      ...(tab === 'archived' ? [fetchArchived()] : []),
    ]);
  }, [fetchMeta, fetchStudents, fetchArchived, tab]);

  const feeMap = useMemo(() => {
    const map = {};
    fees.forEach((fee) => {
      const key = String(fee.student?._id || fee.student);
      if (!map[key]) map[key] = [];
      map[key].push(fee);
    });
    return map;
  }, [fees]);

  const feeInfo = (student) => {
    const history = feeMap[String(student._id)] || [];
    const due = history.reduce((sum, fee) => sum + (Number(fee.remainingAmount) || 0), 0);
    const paid = history.reduce((sum, fee) => sum + (Number(fee.paidAmount) || 0), 0);
    const now = new Date();
    const current = history.find((fee) => fee.month === MONTHS[now.getMonth()] && fee.year === now.getFullYear());
    return { due, paid, current: current?.paymentStatus || 'Pending' };
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch = !term || [student.name, student.fatherName, student.studentPhone, student.parentPhone, student.studentId, student.rollNumber, student.admissionNumber]
        .some((value) => String(value || '').toLowerCase().includes(term));
      return matchesSearch
        && (!filters.class || student.class === filters.class)
        && (!filters.section || student.section === filters.section)
        && (!filters.gender || student.gender === filters.gender)
        && (!filters.status || student.status === filters.status);
    });
  }, [students, search, filters]);

  const totals = useMemo(() => ({
    total: Number(stats.total) || 0,
    active: Number(stats.active) || 0,
    dropped: Number(stats.dropped) || 0,
    archived: Number(stats.archived) || archived.length,
    newThisMonth: Number(stats.newThisMonth) || 0,
    pending: students.reduce((sum, student) => sum + feeInfo(student).due, 0),
  }), [stats, students, archived, feeMap]);

  const openProfile = async (student) => {
    try {
      setBusy(true);
      const res = await axios.get(`/api/students/${student._id}`, { headers: authHeaders() });
      setDetail(res.data);
      setDetailOpen(true);
    } catch (error) {
      toast.error('Unable to open student profile');
    } finally {
      setBusy(false);
    }
  };

  const refreshProfile = async () => {
    if (!detail?.student?._id) return;
    const res = await axios.get(`/api/students/${detail.student._id}`, { headers: authHeaders() });
    setDetail(res.data);
    await fetchAll();
  };

  const openForm = (student = null) => {
    setEditing(student);
    setFormOpen(true);
  };

  const submitStudent = async (form) => {
    setBusy(true);
    try {
      const headers = authHeaders();
      const payload = {
        name: form.name,
        fatherName: form.fatherName,
        studentPhone: form.studentPhone,
        parentPhone: form.parentPhone,
        dateOfBirth: form.dateOfBirth || undefined,
        gender: form.gender,
        address: form.address,
        admissionDate: form.admissionDate,
        class: form.class,
        section: form.section,
        academicYear: String(form.academicYear).trim(),
        monthlyFee: Number(form.monthlyFee),
        feeConcession: Number(form.feeConcession) || 0,
        feeNotes: form.feeNotes,
        photo: form.photo,
        feeMonth: form.feeMonth,
        feeYear: Number(form.feeYear),
        paidCurrentMonth: form.paidCurrentMonth,
        hasPreviousDue: form.hasPreviousDue,
        pendingAmount: form.hasPreviousDue ? Number(form.pendingAmount) || 0 : 0,
        pendingMonths: form.hasPreviousDue ? Number(form.pendingMonths) || 1 : 0,
        pendingDescription: form.hasPreviousDue ? form.pendingDescription : '',
      };

      if (editing) {
        await axios.put(`/api/students/${editing._id}`, payload, { headers });
      } else {
        const res = await axios.post('/api/students', payload, { headers });
        if (res.data?.feeWarning) toast.error(res.data.feeWarning);
      }
      toast.success(editing ? 'Student profile updated' : 'Student admitted successfully');
      setFormOpen(false);
      setEditing(null);
      await Promise.all([fetchStudents(), fetchFees(), fetchStudentMeta(), fetchStats()]);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save student');
    } finally {
      setBusy(false);
    }
  };

  const openPrintable = async (url, fallbackName) => {
    try {
      const res = await axios.get(url, { headers: authHeaders(), responseType: 'blob' });
      const objectUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'text/html' }));
      const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.setAttribute('download', fallbackName);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60000);
    } catch (error) {
      toast.error('Unable to generate printable form');
    }
  };

  const requestArchive = (student) => setConfirm({
    type: 'archive',
    student,
    title: 'Archive this student?',
    message: `${student.name} will be moved to the archived list. Fee receipts, academic history and diary entries are preserved and can be restored at any time.`,
    confirmLabel: 'Archive Student',
  });

  const requestDrop = (student) => setConfirm({
    type: 'drop',
    student,
    title: 'Drop this student?',
    message: `${student.name} will be marked as Dropped. All records are preserved and the student can rejoin later.`,
    confirmLabel: 'Drop Student',
  });

  const handleConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const headers = authHeaders();
      if (confirm.type === 'archive') {
        await axios.delete(`/api/students/${confirm.student._id}`, { headers, data: { reason: 'Archived from student management' } });
        toast.success('Student archived safely');
      } else if (confirm.type === 'drop') {
        await axios.put(`/api/students/${confirm.student._id}/drop`, { reason: 'Dropped from student management' }, { headers });
        toast.success('Student dropped. Records preserved.');
      } else if (confirm.type === 'restore') {
        await axios.post(`/api/students/${confirm.student._id}/restore`, {}, { headers });
        toast.success('Student restored successfully');
      }
      setConfirm(null);
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const rejoin = async (student) => {
    try {
      await axios.put(`/api/students/${student._id}/rejoin`, {}, { headers: authHeaders() });
      toast.success('Student rejoined');
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to rejoin student');
    }
  };

  const statCards = [
    { label: 'Total Students', value: totals.total, icon: Users, tone: 'text-[var(--accent)]' },
    { label: 'Active', value: totals.active, icon: UserCheck, tone: 'text-[var(--success-text)]' },
    { label: 'Dropped', value: totals.dropped, icon: UserX, tone: 'text-[var(--warning-text)]' },
    { label: 'Archived', value: totals.archived, icon: ShieldCheck, tone: 'text-[#2563EB]' },
    { label: 'New This Month', value: totals.newThisMonth, icon: GraduationCap, tone: 'text-[var(--accent)]' },
    { label: 'Pending Fees', value: money(totals.pending), icon: Wallet, tone: 'text-[var(--danger-text)]' },
  ];

  return (
    <DashboardLayout>
      <div className="relative">
        <div className="relative mb-6 overflow-hidden rounded-[24px] border border-white/60 bg-white/40 p-5 shadow-[0_8px_24px_rgba(124,58,237,0.12)] backdrop-blur-xl sm:p-7">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[55%] min-w-[260px] opacity-70">
            <div className="absolute inset-0 bg-gradient-to-l from-[#DDD6FE]/60 via-[#FBCFE8]/30 to-transparent" />
            <div className="absolute right-8 top-6 h-24 w-40 rounded-2xl bg-[#C4B5FD]/50 blur-[2px]" />
            <div className="absolute right-24 top-14 h-16 w-24 rounded-xl bg-[#FBCFE8]/60" />
          </div>
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-[70px] w-[70px] items-center justify-center rounded-[22px] border border-white/70 bg-white/60 text-[#6D28D9] shadow-[0_8px_20px_rgba(124,58,237,0.15)] backdrop-blur-md">
                <GraduationCap size={34} strokeWidth={1.8} />
              </div>
              <div>
                <h1 className="text-[28px] font-bold leading-tight text-[#1E1B4B]">Student Management</h1>
                <p className="mt-1 text-[14px] font-medium text-[#6B7280]">Admissions, profiles, classes, fees &amp; records — all in one place</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => openPrintable('/api/students/admission-form/blank', 'blank-admission-form.html')} className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/80 px-4 py-2.5 text-[12px] font-semibold text-[#1E1B4B] shadow-sm transition hover:-translate-y-0.5 hover:bg-white">
                <FileText size={15} /> Blank Form
              </button>
              <button onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#2E1A87] to-[#4C1D95] px-5 py-2.5 text-[12px] font-semibold text-white shadow-[0_8px_20px_rgba(46,26,135,0.28)] transition hover:-translate-y-0.5">
                <Plus size={16} /> Add New Student
              </button>
            </div>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="flex items-center gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 shadow-[var(--glass-shadow)]">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-input)] ${card.tone}`}><Icon size={20} /></span>
                <div className="min-w-0"><p className="truncate text-[11px] font-medium text-[var(--text-secondary)]">{card.label}</p><p className="text-[18px] font-bold text-[var(--text-primary)]">{card.value}</p></div>
              </div>
            );
          })}
        </div>

        <div className="mb-5 flex gap-1.5 overflow-x-auto rounded-xl bg-[var(--bg-input)] p-1.5">
          {[
            { key: 'students', label: 'Students', icon: Users },
            { key: 'registration', label: 'Registration Desk', icon: GraduationCap },
            { key: 'archived', label: `Archived (${totals.archived})`, icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.key} onClick={() => setTab(item.key)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-semibold transition ${tab === item.key ? 'bg-[var(--bg-card-solid)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'registration' ? (
          <RegistrationDesk classes={meta.classes || []} />
        ) : (
          <>
            {tab === 'students' && (
              <div className="mb-5 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
                <div className="flex flex-col gap-3 lg:flex-row">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={17} />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, father, phone, student ID or roll..." className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2.5 pl-10 pr-4 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { key: 'class', options: meta.classes || [], placeholder: 'All Classes' },
                      { key: 'section', options: meta.sections || [], placeholder: 'All Sections' },
                      { key: 'gender', options: ['Male', 'Female', 'Other'], placeholder: 'All Genders' },
                      { key: 'status', options: ['Active', 'Dropped'], placeholder: 'All Status' },
                    ].map((filter) => (
                      <select key={filter.key} value={filters[filter.key]} onChange={(e) => setFilters({ ...filters, [filter.key]: e.target.value })} className="min-w-[120px] flex-1 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
                        <option value="">{filter.placeholder}</option>
                        {filter.options.map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    ))}
                    {(search || Object.values(filters).some(Boolean)) && (
                      <button onClick={() => { setSearch(''); setFilters({ class: '', section: '', gender: '', status: '' }); }} className="inline-flex items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--danger-text)]"><X size={14} /> Clear</button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]">
              <table className="w-full min-w-[980px] text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-input)]/60 text-[var(--text-secondary)]">
                    {['Student', 'Father Name', 'Class / Section', 'Roll No.', 'Gender', 'Monthly Fee', 'Fee Status', 'Status', 'Actions'].map((heading) => (
                      <th key={heading} className="whitespace-nowrap px-4 py-3 text-left font-semibold">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="9" className="py-14 text-center text-[var(--text-secondary)]">Loading students...</td></tr>
                  ) : (tab === 'students' ? filtered : archived).length === 0 ? (
                    <tr><td colSpan="9" className="py-14 text-center text-[var(--text-secondary)]">{tab === 'students' ? 'No students found' : 'No archived students'}</td></tr>
                  ) : (tab === 'students' ? filtered : archived).map((student) => {
                    const info = feeInfo(student);
                    return (
                      <tr key={student._id} className="border-b border-[var(--border-primary)]/60 transition hover:bg-[var(--bg-hover)]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--accent-light)] text-[11px] font-bold text-[var(--accent)]">
                              {student.photo ? <img src={student.photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : (student.name || 'S').split(' ').map((p) => p[0]).slice(0, 2).join('')}
                            </div>
                            <div className="min-w-0"><p className="font-semibold text-[var(--text-primary)]">{student.name}</p><p className="text-[10px] text-[var(--text-secondary)]">{student.studentId || 'ID pending'} · {student.admissionNumber || '—'}</p></div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-primary)]">{student.fatherName}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{student.class} – {student.section}</td>
                        <td className="px-4 py-3 text-[var(--text-primary)]">{student.rollNumber || '—'}</td>
                        <td className="px-4 py-3"><Pill tone={student.gender === 'Female' ? 'danger' : 'brand'}>{student.gender}</Pill></td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{money(student.monthlyFee)}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {info.due > 0 ? <Pill tone="danger">{money(info.due)} due</Pill> : <Pill tone="success">Fee Clear</Pill>}
                        </td>
                        <td className="px-4 py-3">
                          <Pill tone={student.status === 'Active' ? 'success' : student.status === 'Dropped' ? 'warning' : 'neutral'}>{student.status || 'Active'}</Pill>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {tab === 'students' ? (
                              <>
                                <button onClick={() => openProfile(student)} title="View profile" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><Eye size={14} /></button>
                                <button onClick={() => openForm(student)} title="Edit profile" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><Pencil size={14} /></button>
                                <button onClick={() => openPrintable(`/api/students/${student._id}/admission-form`, `admission-form-${student.name.replace(/\s+/g, '-')}.html`)} title="Print admission form" className="rounded-lg bg-[var(--bg-input)] p-2 text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><Printer size={14} /></button>
                                {student.status === 'Dropped'
                                  ? <button onClick={() => rejoin(student)} title="Rejoin student" className="rounded-lg bg-[var(--success-bg)] p-2 text-[var(--success-text)] transition hover:opacity-75"><LogIn size={14} /></button>
                                  : <button onClick={() => requestDrop(student)} title="Drop student" className="rounded-lg bg-[var(--warning-bg)] p-2 text-[var(--warning-text)] transition hover:opacity-75"><LogOut size={14} /></button>}
                                <button onClick={() => requestArchive(student)} title="Archive student" className="rounded-lg bg-[var(--danger-bg)] p-2 text-[var(--danger-text)] transition hover:opacity-75"><Trash2 size={14} /></button>
                              </>
                            ) : (
                              <button onClick={() => setConfirm({ type: 'restore', student, title: 'Restore student?', message: `${student.name} will be moved back to the active student list. All preserved records remain intact.`, confirmLabel: 'Restore Student' })} title="Restore student" className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success-bg)] px-3 py-2 text-[11px] font-semibold text-[var(--success-text)]"><RotateCcw size={13} /> Restore</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {tab === 'students'
              ? <Pagination page={page} totalPages={totalPages} onChange={setPage} />
              : <Pagination page={archivedPage} totalPages={archivedTotalPages} onChange={setArchivedPage} />}

            <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
              Student removal is a safe archive — financial, academic and diary history is never permanently deleted.
            </p>
          </>
        )}
      </div>

      <StudentFormModal
        open={formOpen}
        student={editing}
        meta={meta}
        busy={busy}
        onPreview={fetchIdPreview}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSubmit={submitStudent}
      />

      <StudentProfileModal
        open={detailOpen}
        detail={detail}
        onClose={() => { setDetailOpen(false); setDetail(null); }}
        onRefresh={refreshProfile}
        classes={meta.classes || []}
        sections={meta.sections || []}
        onEdit={() => {
          setDetailOpen(false);
          openForm(detail?.student);
        }}
        onPrint={(student) => openPrintable(`/api/students/${student._id}/admission-form`, `admission-form-${student.name.replace(/\s+/g, '-')}.html`)}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirm}
        busy={busy}
        title={confirm?.title || 'Confirm action'}
        message={confirm?.message || ''}
        confirmLabel={confirm?.confirmLabel || 'Confirm'}
        tone={confirm?.type === 'restore' ? 'brand' : 'danger'}
      />
    </DashboardLayout>
  );
};

export default Students;
