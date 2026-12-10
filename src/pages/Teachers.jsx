import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/DashboardLayout';
import TeacherFormModal from '../components/teachers/TeacherFormModal';
import TeacherProfileModal from '../components/teachers/TeacherProfileModal';
import TeacherSalaryManager from '../components/teachers/TeacherSalaryManager';
import ClassManager from '../components/students/ClassManager';
import { ConfirmDialog, Pill } from '../components/teachers/ui';
import {
  Plus, Search, Eye, Pencil, Printer, Trash2, RotateCcw, UserRound,
  UserCheck, Wallet, X, FileBarChart, GraduationCap, ShieldCheck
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

const Teachers = () => {
  const [searchParams] = useSearchParams();
  const [teachers, setTeachers] = useState([]);
  const [archived, setArchived] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [classConfigs, setClassConfigs] = useState([]);
  const [classMeta, setClassMeta] = useState({ classes: [], sections: [], sectionsByClass: {} });
  const [meta, setMeta] = useState({ classes: [], subjects: [] });
  const [stats, setStats] = useState({ total: 0, active: 0, archived: 0 });
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [filters, setFilters] = useState({ class: '', subject: '', gender: '', status: '' });
  const [tab, setTab] = useState('teachers');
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

  const fetchMeta = useCallback(async () => {
    try {
      const [salaryRes, metaRes, statsRes] = await Promise.all([
        axios.get('/api/salaries', { headers: authHeaders() }),
        axios.get('/api/teachers/meta', { headers: authHeaders() }),
        axios.get('/api/teachers/stats', { headers: authHeaders() }),
      ]);
      setSalaries(salaryRes.data || []);
      setMeta(metaRes.data || { classes: [], subjects: [] });
      setStats(statsRes.data || {});
    } catch (error) {
      console.error('Failed to load teacher module metadata:', error);
      toast.error('Unable to load teacher records');
    }
  }, []);

  const fetchClassData = useCallback(async () => {
    try {
      const [configsRes, metaRes] = await Promise.all([
        axios.get('/api/students/classes', { headers: authHeaders() }),
        axios.get('/api/students/meta', { headers: authHeaders() }),
      ]);
      setClassConfigs(configsRes.data || []);
      setClassMeta(metaRes.data || { classes: [], sections: [], sectionsByClass: {} });
    } catch (error) {
      console.error('Failed to load class management metadata:', error);
    }
  }, []);

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/teachers', {
        headers: authHeaders(),
        params: { page, limit: PAGE_SIZE, search: debouncedSearch },
      });
      setTeachers(res.data || []);
      setTotalPages(Number(res.headers['x-total-pages']) || 1);
    } catch (error) {
      console.error('Failed to load teachers:', error);
      toast.error('Unable to load teacher records');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  const fetchArchived = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/teachers', {
        headers: authHeaders(),
        params: { archived: 'true', page: archivedPage, limit: PAGE_SIZE },
      });
      setArchived(res.data || []);
      setArchivedTotalPages(Number(res.headers['x-total-pages']) || 1);
    } catch (error) {
      console.error('Failed to load archived teachers:', error);
      toast.error('Unable to load archived teachers');
    } finally {
      setLoading(false);
    }
  }, [archivedPage]);

  useEffect(() => { fetchMeta(); }, [fetchMeta]);
  useEffect(() => { fetchClassData(); }, [fetchClassData]);
  useEffect(() => { fetchTeachers(); }, [fetchTeachers]);
  useEffect(() => { if (tab === 'archived') fetchArchived(); }, [tab, fetchArchived]);

  const fetchAll = useCallback(async () => {
    await Promise.all([
      fetchMeta(),
      fetchClassData(),
      fetchTeachers(),
      ...(tab === 'archived' ? [fetchArchived()] : []),
    ]);
  }, [fetchMeta, fetchClassData, fetchTeachers, fetchArchived, tab]);

  const salaryMap = useMemo(() => {
    const map = {};
    salaries.forEach((salary) => {
      const key = String(salary.teacher?._id || salary.teacher);
      if (!map[key]) map[key] = [];
      map[key].push(salary);
    });
    return map;
  }, [salaries]);

  const salaryInfo = (teacher) => {
    const history = salaryMap[String(teacher._id)] || [];
    const due = history.reduce((sum, salary) => sum + (Number(salary.remainingAmount) || 0), 0);
    const paid = history.reduce((sum, salary) => sum + (Number(salary.paidAmount) || 0), 0);
    const now = new Date();
    const current = history.find((salary) => salary.month === MONTHS[now.getMonth()] && salary.year === now.getFullYear());
    return { due, paid, current: current?.paymentStatus || 'Unpaid', records: history.length };
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return teachers.filter((teacher) => {
      const matchesSearch = !term || [
        teacher.name, teacher.phone, teacher.email, teacher.teacherId,
        ...(teacher.subjects || []), ...(teacher.assignedSubjects || []), ...(teacher.assignedClasses || []),
      ].some((value) => String(value || '').toLowerCase().includes(term));
      return matchesSearch
        && (!filters.class || (teacher.assignedClasses || []).includes(filters.class))
        && (!filters.subject || (teacher.assignedSubjects?.length ? teacher.assignedSubjects : teacher.subjects || []).includes(filters.subject))
        && (!filters.gender || teacher.gender === filters.gender)
        && (!filters.status || (teacher.salaryStatus || 'Unpaid') === filters.status);
    });
  }, [teachers, search, filters]);

  const totals = useMemo(() => ({
    total: Number(stats.total) || 0,
    active: Number(stats.active) || 0,
    archived: Number(stats.archived) || archived.length,
    pending: teachers.reduce((sum, teacher) => sum + salaryInfo(teacher).due, 0),
  }), [stats, teachers, archived, salaryMap]);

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

  const openForm = (teacher = null) => {
    setEditing(teacher);
    setFormOpen(true);
  };

  const saveSalaryExtras = async (teacherId, form, headers) => {
    const existingResponse = await axios.get(`/api/salaries/teacher/${teacherId}`, { headers });
    const existing = existingResponse.data || [];
    if (form.salaryMonth) {
      const paidAmount = form.paidCurrentMonth ? Number(form.salary) : 0;
      const alreadyRecorded = existing.some((salary) => salary.month === form.salaryMonth && salary.year === form.salaryYear);
      if (!alreadyRecorded) {
        await axios.post('/api/salaries', {
          teacher: teacherId,
          month: form.salaryMonth,
          year: form.salaryYear,
          monthlySalary: Number(form.salary),
          paidAmount,
        }, { headers });
      }
    }
    if (form.hasPreviousDue && form.pendingAmount) {
      const count = parseInt(form.pendingMonths, 10) || 1;
      const perMonth = Math.round(Number(form.pendingAmount) / count);
      for (let index = 0; index < count; index += 1) {
        let monthIndex = MONTHS.indexOf(form.salaryMonth) - (index + 1);
        const dueMonth = monthIndex >= 0 ? MONTHS[monthIndex] : MONTHS[12 + monthIndex];
        const dueYear = monthIndex >= 0 ? form.salaryYear : form.salaryYear - 1;
        if (!existing.some((salary) => salary.month === dueMonth && salary.year === dueYear)) {
          await axios.post('/api/salaries', {
            teacher: teacherId,
            month: dueMonth,
            year: dueYear,
            monthlySalary: perMonth,
            paidAmount: 0,
          }, { headers });
        }
      }
    }
  };

  const submitTeacher = async (form) => {
    setBusy(true);
    try {
      const headers = authHeaders();
      const payload = {
        name: form.name,
        fatherName: form.fatherName,
        phone: form.phone,
        email: form.email,
        emergencyContact: form.emergencyContact,
        gender: form.gender,
        joiningDate: form.joiningDate,
        address: form.address,
        photo: form.photo,
        experience: form.experience,
        notes: form.notes,
        qualifications: form.qualifications,
        salary: Number(form.salary),
        salaryDueDay: Number(form.salaryDueDay),
        salaryDetails: {
          bankName: form.bankName,
          accountNumber: form.accountNumber,
          ifsc: form.ifsc,
          branchCode: form.branchCode,
          paymentMethod: form.paymentMethod,
          allowances: Number(form.allowances) || 0,
          notes: form.salaryNotes,
        },
      };

      let teacherId;
      if (editing) {
        teacherId = editing._id;
        await axios.put(`/api/teachers/${teacherId}`, payload, { headers });
      } else {
        const response = await axios.post('/api/teachers', payload, { headers });
        teacherId = response.data._id;
      }
      await saveSalaryExtras(teacherId, form, headers);
      toast.success(editing ? 'Teacher record updated' : 'Teacher added successfully');
      setFormOpen(false);
      setEditing(null);
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save teacher');
    } finally {
      setBusy(false);
    }
  };

  const openPrintable = async (url, fallbackName) => {
    try {
      const response = await axios.get(url, { headers: authHeaders(), responseType: 'blob' });
      const objectUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/html' }));
      const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.setAttribute('download', fallbackName);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60000);
    } catch (error) {
      toast.error('Unable to generate printable report');
    }
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const headers = authHeaders();
      if (confirm.type === 'archive') {
        await axios.delete(`/api/teachers/${confirm.teacher._id}`, { headers, data: { reason: 'Archived from teacher management' } });
        toast.success('Teacher archived safely');
      } else if (confirm.type === 'restore') {
        await axios.post(`/api/teachers/${confirm.teacher._id}/restore`, {}, { headers });
        toast.success('Teacher restored successfully');
      }
      setConfirm(null);
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const statCards = [
    { label: 'Total Teachers', value: totals.total, icon: UserRound, tone: 'text-[var(--accent)]' },
    { label: 'Active', value: totals.active, icon: UserCheck, tone: 'text-[var(--success-text)]' },
    { label: 'Archived', value: totals.archived, icon: ShieldCheck, tone: 'text-[var(--warning-text)]' },
    { label: 'Pending Salaries', value: money(totals.pending), icon: Wallet, tone: 'text-[var(--danger-text)]' },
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
                <h1 className="text-[28px] font-bold leading-tight text-[#1E1B4B]">Teacher Management</h1>
                <p className="mt-1 text-[14px] font-medium text-[#6B7280]">Profiles, qualifications, assignments, salaries &amp; monthly reports</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#2E1A87] to-[#4C1D95] px-5 py-2.5 text-[12px] font-semibold text-white shadow-[0_8px_20px_rgba(46,26,135,0.28)] transition hover:-translate-y-0.5">
                <Plus size={16} /> Add New Teacher
              </button>
            </div>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            { key: 'teachers', label: 'Teachers', icon: UserRound },
            { key: 'archived', label: `Archived (${totals.archived})`, icon: ShieldCheck },
            { key: 'salaries', label: 'Salary Payments', icon: Wallet },
            { key: 'classes', label: 'Classes & Sections', icon: GraduationCap },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.key} onClick={() => setTab(item.key)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-semibold transition ${tab === item.key ? 'bg-[var(--bg-card-solid)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'classes' ? (
          <ClassManager
            configs={classConfigs}
            classes={classMeta.classes?.length ? classMeta.classes : (meta.classes || [])}
            sections={classMeta.sections || []}
            sectionsByClass={classMeta.sectionsByClass || {}}
            onRefresh={fetchAll}
          />
        ) : tab === 'salaries' ? (
          <TeacherSalaryManager teachers={teachers.concat(archived)} salaries={salaries} onRefresh={fetchAll} />
        ) : (
          <>
            {tab === 'teachers' && (
              <div className="mb-5 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
                <div className="flex flex-col gap-3 lg:flex-row">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={17} />
                    <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, phone, ID, subject or class..." className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2.5 pl-10 pr-4 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { key: 'class', options: meta.classes || [], placeholder: 'All Classes' },
                      { key: 'subject', options: meta.subjects || [], placeholder: 'All Subjects' },
                      { key: 'gender', options: ['Male', 'Female', 'Other'], placeholder: 'All Genders' },
                      { key: 'status', options: ['Paid', 'Partially Paid', 'Unpaid'], placeholder: 'All Salary Status' },
                    ].map((filter) => (
                      <select key={filter.key} value={filters[filter.key]} onChange={(event) => setFilters({ ...filters, [filter.key]: event.target.value })} className="min-w-[120px] flex-1 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
                        <option value="">{filter.placeholder}</option>
                        {filter.options.map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    ))}
                    {(search || Object.values(filters).some(Boolean)) && (
                      <button onClick={() => { setSearch(''); setFilters({ class: '', subject: '', gender: '', status: '' }); }} className="inline-flex items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--danger-text)]"><X size={14} /> Clear</button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]">
              <table className="w-full min-w-[1100px] text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-input)]/60 text-[var(--text-secondary)]">
                    {['Teacher', 'Contact', 'Qualification', 'Subjects', 'Classes', 'Monthly Salary', 'Salary Status', 'Joining Date', 'Actions'].map((heading) => (
                      <th key={heading} className="whitespace-nowrap px-4 py-3 text-left font-semibold">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="9" className="py-14 text-center text-[var(--text-secondary)]">Loading teachers...</td></tr>
                  ) : (tab === 'teachers' ? filtered : archived).length === 0 ? (
                    <tr><td colSpan="9" className="py-14 text-center text-[var(--text-secondary)]">{tab === 'teachers' ? 'No teachers found' : 'No archived teachers'}</td></tr>
                  ) : (tab === 'teachers' ? filtered : archived).map((teacher) => {
                    const info = salaryInfo(teacher);
                    const subjects = teacher.assignedSubjects?.length ? teacher.assignedSubjects : teacher.subjects || [];
                    return (
                      <tr key={teacher._id} className="border-b border-[var(--border-primary)]/60 transition hover:bg-[var(--bg-hover)]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--accent-light)] text-[11px] font-bold text-[var(--accent)]">
                              {teacher.photo ? <img src={teacher.photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : (teacher.name || 'T').split(' ').map((part) => part[0]).slice(0, 2).join('')}
                            </div>
                            <div className="min-w-0"><p className="font-semibold text-[var(--text-primary)]">{teacher.name}</p><p className="text-[10px] text-[var(--text-secondary)]">{teacher.teacherId || 'ID pending'}</p></div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><p className="text-[var(--text-primary)]">{teacher.phone}</p><p className="text-[10px] text-[var(--text-secondary)]">{teacher.email || '—'}</p></td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{teacher.qualifications?.[0]?.degree || '—'}</td>
                        <td className="px-4 py-3"><div className="flex max-w-[180px] flex-wrap gap-1">{subjects.slice(0, 3).map((subject) => <Pill key={subject} tone="brand">{subject}</Pill>)}{subjects.length > 3 && <span className="text-[10px] text-[var(--text-muted)]">+{subjects.length - 3}</span>}{!subjects.length && '—'}</div></td>
                        <td className="px-4 py-3"><div className="flex max-w-[150px] flex-wrap gap-1">{(teacher.assignedClasses || []).slice(0, 3).map((className) => <Pill key={className} tone="success">{className}</Pill>)}{!teacher.assignedClasses?.length && '—'}</div></td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{money(teacher.salary)}</td>
                        <td className="whitespace-nowrap px-4 py-3">{info.due > 0 ? <Pill tone="danger">{money(info.due)} due</Pill> : <Pill tone="success">Salary Clear</Pill>}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{teacher.joiningDate ? new Date(teacher.joiningDate).toLocaleDateString('en-GB') : '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {tab === 'teachers' ? (
                              <>
                                <button onClick={() => openProfile(teacher)} title="View profile" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><Eye size={14} /></button>
                                <button onClick={() => openForm(teacher)} title="Edit profile" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><Pencil size={14} /></button>
                                <button onClick={() => openPrintable(`/api/teachers/${teacher._id}/profile-print`, `${String(teacher.name).replace(/\s+/g, '-')}-profile.html`)} title="Print profile" className="rounded-lg bg-[var(--bg-input)] p-2 text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><Printer size={14} /></button>
                                <button onClick={() => openPrintable(`/api/teachers/${teacher._id}/report`, `${String(teacher.name).replace(/\s+/g, '-')}-monthly-report.html`)} title="Print monthly report" className="rounded-lg bg-[var(--bg-input)] p-2 text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><FileBarChart size={14} /></button>
                                <button onClick={() => setConfirm({ type: 'archive', teacher, title: 'Archive this teacher?', message: `${teacher.name} will be moved to the archived list. Salary records, receipts and profile history are preserved and can be restored at any time.`, confirmLabel: 'Archive Teacher' })} title="Archive teacher" className="rounded-lg bg-[var(--danger-bg)] p-2 text-[var(--danger-text)] transition hover:opacity-75"><Trash2 size={14} /></button>
                              </>
                            ) : (
                              <button onClick={() => setConfirm({ type: 'restore', teacher, title: 'Restore teacher?', message: `${teacher.name} will be moved back to the active teacher list. All preserved records remain intact.`, confirmLabel: 'Restore Teacher' })} title="Restore teacher" className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success-bg)] px-3 py-2 text-[11px] font-semibold text-[var(--success-text)]"><RotateCcw size={13} /> Restore</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {tab === 'teachers'
              ? <Pagination page={page} totalPages={totalPages} onChange={setPage} />
              : <Pagination page={archivedPage} totalPages={archivedTotalPages} onChange={setArchivedPage} />}

            <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
              Teacher removal is a safe archive — salary payments, receipts, qualifications and assignment history are never permanently deleted.
            </p>
          </>
        )}
      </div>

      <TeacherFormModal
        open={formOpen}
        teacher={editing}
        meta={meta}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSubmit={submitTeacher}
      />

      <TeacherProfileModal
        open={detailOpen}
        detail={detail}
        onClose={() => { setDetailOpen(false); setDetail(null); }}
        onRefresh={refreshProfile}
        onEdit={() => {
          setDetailOpen(false);
          openForm(detail?.teacher);
        }}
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

export default Teachers;
