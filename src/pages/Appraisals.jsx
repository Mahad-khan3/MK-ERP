import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { downloadBlob, fetchAllPages } from '../lib/apiClient';
import DashboardLayout from '../components/DashboardLayout';
import { StatCard, Pill, ConfirmDialog, EmptyState, Field, inputClass } from '../components/teachers/ui';
import { EmployeeModal, AppraisalModal } from '../components/appraisals/AppraisalModals';
import {
  RefreshCw, Plus, Pencil, Trash2, RotateCcw, Download, Printer, Users, ClipboardCheck,
  History, FileText, Search, TrendingUp, UserCog, GraduationCap, Briefcase, CalendarDays, AlertCircle,
} from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const newReference = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `AP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
};
const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '—');
const formatMoney = (value) => `PKR ${Number(value || 0).toLocaleString()}`;
const gradeTone = (grade) => {
  if (['A', 'B', 'Excellent', 'Very Good'].includes(grade)) return 'success';
  if (['C', 'Good', 'Satisfactory'].includes(grade)) return 'brand';
  if (['D', 'Needs Improvement'].includes(grade)) return 'warning';
  return 'danger';
};

const TABS = [
  { id: 'employees', label: 'Employee Records', icon: Briefcase },
  { id: 'teacherEvaluation', label: 'Teacher Evaluation', icon: GraduationCap },
  { id: 'employeeEvaluation', label: 'Employee Evaluation', icon: UserCog },
  { id: 'history', label: 'Evaluation History', icon: History },
  { id: 'report', label: 'Detailed Report', icon: FileText },
  { id: 'settings', label: 'Criteria & Grades', icon: UserCog },
];

const Appraisals = () => {
  const now = new Date();
  const [tab, setTab] = useState('employees');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [archivedEmployees, setArchivedEmployees] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [teachers, setTeachers] = useState([]);
  const [appraisals, setAppraisals] = useState([]);
  const [templates, setTemplates] = useState({ Teacher: [], Employee: [] });
  const [config, setConfig] = useState({ teacherCriteria: [], employeeCriteria: [], gradeRules: [] });
  const [configForm, setConfigForm] = useState({ teacherCriteria: [], employeeCriteria: [], gradeRules: [] });
  const [savingConfig, setSavingConfig] = useState(false);
  const [teacherPersonId, setTeacherPersonId] = useState('');
  const [employeePersonId, setEmployeePersonId] = useState('');
  const [historyPersonType, setHistoryPersonType] = useState('Employee');
  const [historyPersonId, setHistoryPersonId] = useState('');
  const [historyRows, setHistoryRows] = useState([]);
  const [reportPersonType, setReportPersonType] = useState('Employee');
  const [reportPersonId, setReportPersonId] = useState('');
  const [report, setReport] = useState(null);
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState(MONTHS[now.getMonth()]);
  const [year, setYear] = useState(now.getFullYear());
  const [employeeModal, setEmployeeModal] = useState({ open: false, employee: null });
  const [appraisalModal, setAppraisalModal] = useState({ open: false, appraisal: null, person: null, personType: 'Employee' });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const appraisalQuery = useMemo(() => ({
    month, year,
    ...(search ? { search } : {}),
  }), [month, year, search]);
  const historyPeople = useMemo(() => historyPersonType === 'Teacher' ? teachers : employees, [historyPersonType, teachers, employees]);
  const reportPeople = useMemo(() => reportPersonType === 'Teacher' ? teachers : employees, [reportPersonType, teachers, employees]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [employeesRes, archivedRes, teachersRes, appraisalsRes, templatesRes, configRes] = await Promise.all([
        api.get('/api/appraisals/employees'),
        api.get('/api/appraisals/employees', { params: { archived: true } }),
        fetchAllPages('/api/teachers'),
        api.get('/api/appraisals', { params: appraisalQuery }),
        api.get('/api/appraisals/templates'),
        api.get('/api/appraisals/config'),
      ]);
      const employeeRows = employeesRes.data || [];
      const teacherRows = (teachersRes || []).filter((item) => !item.isDeleted);
      setEmployees(employeeRows);
      setArchivedEmployees(archivedRes.data || []);
      setTeachers(teacherRows);
      setAppraisals(appraisalsRes.data || []);
      setTemplates(templatesRes.data || { Teacher: [], Employee: [] });
      const nextConfig = configRes.data || { teacherCriteria: [], employeeCriteria: [], gradeRules: [] };
      setConfig(nextConfig);
      setConfigForm(nextConfig);
      setEmployeePersonId((current) => current && employeeRows.some((item) => item._id === current) ? current : (employeeRows[0]?._id || ''));
      setTeacherPersonId((current) => current && teacherRows.some((item) => item._id === current) ? current : (teacherRows[0]?._id || ''));
      setHistoryPersonId((current) => current && historyPeople.some((item) => item._id === current) ? current : (historyPeople[0]?._id || ''));
      setReportPersonId((current) => current && reportPeople.some((item) => item._id === current) ? current : (reportPeople[0]?._id || ''));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load appraisal data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [appraisalQuery]);
  useEffect(() => { setHistoryPersonId(historyPeople[0]?._id || ''); }, [historyPersonType]);
  useEffect(() => { setReportPersonId(reportPeople[0]?._id || ''); }, [reportPersonType]);

  useEffect(() => {
    if (!historyPersonId) {
      setHistoryRows([]);
      return;
    }
    api.get(`/api/appraisals/history/${historyPersonType}/${historyPersonId}`)
      .then((res) => setHistoryRows(res.data || []))
      .catch((error) => toast.error(error.response?.data?.message || 'Failed to load evaluation history'));
  }, [historyPersonType, historyPersonId, appraisals]);

  useEffect(() => {
    if (!reportPersonId) {
      setReport(null);
      return;
    }
    api.get(`/api/appraisals/report/${reportPersonType}/${reportPersonId}`)
      .then((res) => setReport(res.data))
      .catch((error) => toast.error(error.response?.data?.message || 'Failed to load detailed report'));
  }, [reportPersonType, reportPersonId, appraisals]);

  const saveEmployee = async (payload) => {
    setBusy(true);
    try {
      const editing = Boolean(employeeModal.employee?._id);
      const body = { ...payload, idempotencyKey: employeeModal.employee?.idempotencyKey || newReference() };
      if (editing) await api.put(`/api/appraisals/employees/${employeeModal.employee._id}`, body);
      else await api.post('/api/appraisals/employees', body);
      toast.success(editing ? 'Employee updated' : 'Employee added');
      setEmployeeModal({ open: false, employee: null });
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save employee');
    } finally {
      setBusy(false);
    }
  };

  const archiveEmployee = async () => {
    if (!deleteTarget?.item) return;
    setBusy(true);
    try {
      await api.delete(`/api/appraisals/employees/${deleteTarget.item._id}`);
      toast.success('Employee archived');
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to archive employee');
    } finally {
      setBusy(false);
    }
  };

  const restoreEmployee = async (employee) => {
    setBusy(true);
    try {
      await api.post(`/api/appraisals/employees/${employee._id}/restore`, {});
      toast.success('Employee restored');
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to restore employee');
    } finally {
      setBusy(false);
    }
  };

  const openAppraisalModal = (personType, person, appraisal = null) => {
    setAppraisalModal({ open: true, appraisal, person, personType });
  };

  const saveAppraisal = async (payload) => {
    const { person, personType, appraisal } = appraisalModal;
    if (!person) return;
    setBusy(true);
    try {
      const body = {
        ...payload,
        personType,
        personId: person._id,
        idempotencyKey: appraisal?.idempotencyKey || newReference(),
      };
      if (appraisal?._id) await api.put(`/api/appraisals/appraisals/${appraisal._id}`, body);
      else await api.post('/api/appraisals/appraisals', body);
      toast.success(appraisal?._id ? 'Evaluation updated' : 'Evaluation saved');
      setAppraisalModal({ open: false, appraisal: null, person: null, personType: 'Employee' });
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save evaluation');
    } finally {
      setBusy(false);
    }
  };

  const archiveAppraisal = async () => {
    if (!deleteTarget?.item) return;
    setBusy(true);
    try {
      await api.delete(`/api/appraisals/appraisals/${deleteTarget.item._id}`);
      toast.success('Evaluation archived');
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to archive evaluation');
    } finally {
      setBusy(false);
    }
  };

  const updateConfigRow = (group, index, key, value) => {
    setConfigForm((current) => ({
      ...current,
      [group]: current[group].map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row),
    }));
  };

  const addConfigRow = (group, row) => {
    setConfigForm((current) => ({ ...current, [group]: [...current[group], row] }));
  };

  const removeConfigRow = (group, index) => {
    setConfigForm((current) => ({ ...current, [group]: current[group].filter((_, rowIndex) => rowIndex !== index) }));
  };

  const saveConfig = async () => {
    setSavingConfig(true);
    try {
      const res = await api.put('/api/appraisals/config', configForm);
      toast.success('Appraisal criteria and grade rules saved');
      setConfig(res.data);
      setConfigForm(res.data);
      setTemplates({ Teacher: res.data.teacherCriteria.map((item) => item.name), Employee: res.data.employeeCriteria.map((item) => item.name) });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save appraisal settings');
    } finally {
      setSavingConfig(false);
    }
  };

  const downloadExport = async (extension, print = false) => {
    if (!reportPersonId) return toast.error('Select a person first');
    setBusy(true);
    try {
      const path = `/api/appraisals/report/${reportPersonType}/${reportPersonId}/${extension}`;
      const res = await api.get(path, { responseType: 'blob' });
      if (print) {
        const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/html' }));
        const opened = window.open(url, '_blank');
        if (!opened) toast.error('Allow pop-ups to print the report');
        window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } else {
        downloadBlob(res.data, `appraisal-report.${extension}`);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to export report');
    } finally {
      setBusy(false);
    }
  };

  const filteredAppraisals = appraisals;
  const averagePercentage = filteredAppraisals.length ? Math.round(filteredAppraisals.reduce((sum, item) => sum + Number(item.percentage || 0), 0) / filteredAppraisals.length * 100) / 100 : 0;
  const employeeRows = showArchived ? archivedEmployees : employees;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold text-[var(--text-primary)]">Appraisals & Employee Management</h1>
            <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Employee records, weighted teacher and staff evaluations, history and configurable grade rules.</p>
          </div>
          <button onClick={() => { loadData(); }} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><RefreshCw size={14} /> Refresh</button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Employees" value={employees.length} icon={Briefcase} />
          <StatCard label="Teachers" value={teachers.length} icon={GraduationCap} tone="text-[#10B981]" />
          <StatCard label="Evaluations" value={filteredAppraisals.length} icon={ClipboardCheck} tone="text-[#3B82F6]" />
          <StatCard label="Average Score" value={`${averagePercentage}%`} icon={TrendingUp} tone="text-[#F59E0B]" />
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition ${tab === id ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {tab === 'employees' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button onClick={() => setShowArchived(false)} className={`rounded-xl px-3 py-2 text-[12px] font-semibold ${!showArchived ? 'bg-[var(--accent-light)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>Active</button>
                <button onClick={() => setShowArchived(true)} className={`rounded-xl px-3 py-2 text-[12px] font-semibold ${showArchived ? 'bg-[var(--accent-light)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>Archived</button>
              </div>
              <button onClick={() => setEmployeeModal({ open: true, employee: { _id: '' } })} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2 text-[12px] font-semibold text-white"><Plus size={14} /> Add Employee</button>
            </div>
            <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--glass-shadow)]">
              {employeeRows.length ? (
                <table className="w-full min-w-[900px] text-left text-[12px]">
                  <thead className="bg-[var(--bg-input)] text-[11px] uppercase text-[var(--text-secondary)]">
                    <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Designation</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Joining</th><th className="px-4 py-3">Salary</th><th className="px-4 py-3">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-primary)]">
                    {employeeRows.map((employee) => (
                      <tr key={employee._id} className="hover:bg-[var(--bg-hover)]">
                        <td className="px-4 py-3"><p className="font-semibold text-[var(--text-primary)]">{employee.name}</p><p className="text-[11px] text-[var(--text-secondary)]">{employee.employeeId}</p></td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{employee.designation}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{employee.department || '—'}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]"><p>{employee.phone}</p><p className="text-[11px]">{employee.email || '—'}</p></td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDate(employee.joiningDate)}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{formatMoney(employee.salary)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button onClick={() => openAppraisalModal('Employee', employee)} className="rounded-lg border border-[var(--border-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent)]">Evaluate</button>
                            {!showArchived && <button onClick={() => setEmployeeModal({ open: true, employee })} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)]"><Pencil size={13} /></button>}
                            {showArchived ? (
                              <button onClick={() => restoreEmployee(employee)} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--success-text)]" title="Restore"><RotateCcw size={13} /></button>
                            ) : (
                              <button onClick={() => setDeleteTarget({ kind: 'employee', item: employee })} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--danger-text)]"><Trash2 size={13} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <EmptyState icon={Briefcase} title={showArchived ? 'No archived employees' : 'No employees yet'} message={showArchived ? 'Archived employee records will appear here.' : 'Add your first employee record.'} />}
            </div>
          </div>
        )}

        {(tab === 'teacherEvaluation' || tab === 'employeeEvaluation') && (
          <div className="space-y-4">
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <div className="flex flex-wrap items-end gap-3">
                <Field label={tab === 'teacherEvaluation' ? 'Select Teacher' : 'Select Employee'} className="min-w-[260px] flex-1">
                  <select value={tab === 'teacherEvaluation' ? teacherPersonId : employeePersonId} onChange={(event) => tab === 'teacherEvaluation' ? setTeacherPersonId(event.target.value) : setEmployeePersonId(event.target.value)} className={inputClass}>
                    <option value="">Select a person</option>
                    {(tab === 'teacherEvaluation' ? teachers : employees).map((person) => <option key={person._id} value={person._id}>{person.name} — {person.teacherId || person.employeeId || person.designation || 'Teacher'}</option>)}
                  </select>
                </Field>
                <button
                  onClick={() => {
                    const personType = tab === 'teacherEvaluation' ? 'Teacher' : 'Employee';
                    const person = (tab === 'teacherEvaluation' ? teachers : employees).find((item) => item._id === (tab === 'teacherEvaluation' ? teacherPersonId : employeePersonId));
                    if (person) openAppraisalModal(personType, person);
                    else toast.error('Select a person first');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white"
                >
                  <Plus size={14} /> New Evaluation
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)]/40 px-3 py-2 text-[11px] text-[var(--warning-text)]"><AlertCircle size={13} /> Existing teachers are evaluated from Teacher records only. Do not duplicate them as employees.</div>
            </div>
            <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]">
              {appraisals.filter((item) => item.personType === (tab === 'teacherEvaluation' ? 'Teacher' : 'Employee')).length ? (
                <table className="w-full min-w-[900px] text-left text-[12px]">
                  <thead className="bg-[var(--bg-input)] text-[11px] uppercase text-[var(--text-secondary)]">
                    <tr><th className="px-4 py-3">Person</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Score</th><th className="px-4 py-3">Grade</th><th className="px-4 py-3">Remarks</th><th className="px-4 py-3">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-primary)]">
                    {appraisals.filter((item) => item.personType === (tab === 'teacherEvaluation' ? 'Teacher' : 'Employee')).map((item) => (
                      <tr key={item._id} className="hover:bg-[var(--bg-hover)]">
                        <td className="px-4 py-3"><p className="font-semibold text-[var(--text-primary)]">{item.personName}</p><p className="text-[11px] text-[var(--text-secondary)]">{item.personCode}</p></td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDate(item.evaluationDate)}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{item.period}</td>
                        <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{item.score}/5 · {item.percentage}%</td>
                        <td className="px-4 py-3"><Pill tone={gradeTone(item.grade)}>{item.grade}</Pill></td>
                        <td className="max-w-[240px] truncate px-4 py-3 text-[var(--text-secondary)]">{item.remarks || '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button onClick={() => {
                              const person = (tab === 'teacherEvaluation' ? teachers : employees).find((entry) => entry._id === String(item.person));
                              if (person) openAppraisalModal(item.personType, person, item);
                              else toast.error('Person record not available for editing');
                            }} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)]"><Pencil size={13} /></button>
                            <button onClick={() => setDeleteTarget({ kind: 'appraisal', item })} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--danger-text)]"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <EmptyState icon={ClipboardCheck} title="No evaluations yet" message="Create an evaluation to start tracking performance." />}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <Field label="Person Type"><select value={historyPersonType} onChange={(event) => setHistoryPersonType(event.target.value)} className={inputClass}><option value="Employee">Employee</option><option value="Teacher">Teacher</option></select></Field>
              <Field label="Person" className="min-w-[240px] flex-1"><select value={historyPersonId} onChange={(event) => setHistoryPersonId(event.target.value)} className={inputClass}><option value="">Select a person</option>{historyPeople.map((person) => <option key={person._id} value={person._id}>{person.name} — {person.employeeId || person.teacherId || '—'}</option>)}</select></Field>
            </div>
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border-primary)] pb-3"><h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Evaluation History</h3><Pill tone="neutral">{historyRows.length} records</Pill></div>
              {historyRows.length ? (
                <div className="space-y-3">
                  {historyRows.map((item) => (
                    <div key={item._id} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2"><Pill tone="brand">{formatDate(item.evaluationDate)}</Pill><Pill tone="neutral">{item.period}</Pill><Pill tone={gradeTone(item.grade)}>{item.grade}</Pill><Pill tone={item.status === 'Final' ? 'success' : 'warning'}>{item.status}</Pill></div>
                        <span className="text-[13px] font-bold text-[var(--text-primary)]">{item.score}/5 · {item.percentage}%</span>
                      </div>
                      <p className="mt-3 text-[12px] text-[var(--text-secondary)]"><span className="font-semibold text-[var(--text-primary)]">Remarks:</span> {item.remarks || '—'}</p>
                      <div className="mt-2 grid grid-cols-1 gap-2 text-[11px] text-[var(--text-secondary)] sm:grid-cols-3">
                        <p><span className="font-semibold text-[var(--text-primary)]">Strengths:</span> {item.strengths || '—'}</p>
                        <p><span className="font-semibold text-[var(--text-primary)]">Improvements:</span> {item.improvements || '—'}</p>
                        <p><span className="font-semibold text-[var(--text-primary)]">Goals:</span> {item.goals || '—'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={History} title="No history found" message="Select a person with evaluations." />}
            </div>
          </div>
        )}

        {tab === 'report' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <Field label="Person Type"><select value={reportPersonType} onChange={(event) => setReportPersonType(event.target.value)} className={inputClass}><option value="Employee">Employee</option><option value="Teacher">Teacher</option></select></Field>
              <Field label="Person" className="min-w-[240px] flex-1"><select value={reportPersonId} onChange={(event) => setReportPersonId(event.target.value)} className={inputClass}><option value="">Select a person</option>{reportPeople.map((person) => <option key={person._id} value={person._id}>{person.name} — {person.employeeId || person.teacherId || '—'}</option>)}</select></Field>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => downloadExport('xls')} disabled={!reportPersonId || busy} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><Download size={14} /> Excel</button>
                <button onClick={() => downloadExport('pdf')} disabled={!reportPersonId || busy} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><FileText size={14} /> PDF</button>
                <button onClick={() => downloadExport('print', true)} disabled={!reportPersonId || busy} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><Printer size={14} /> Print</button>
              </div>
            </div>
            {report ? (
              <div className="space-y-4">
                <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-[18px] font-bold text-[var(--text-primary)]">{report.snapshot.personName}</h2>
                      <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{report.snapshot.personCode} · {report.snapshot.designation} · {report.snapshot.department || '—'}</p>
                    </div>
                    <Pill tone="brand">{report.personType}</Pill>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard label="Evaluations" value={report.summary.evaluations} icon={ClipboardCheck} />
                    <StatCard label="Latest Score" value={`${report.summary.latestScore}/5`} icon={TrendingUp} tone="text-[#10B981]" />
                    <StatCard label="Average %" value={`${report.summary.averagePercentage}%`} icon={CalendarDays} tone="text-[#3B82F6]" />
                    <StatCard label="Latest Grade" value={report.summary.latestGrade} icon={Users} tone="text-[#F59E0B]" />
                  </div>
                </div>
                {report.appraisals.length ? (
                  <div className="space-y-3">
                    {report.appraisals.map((item) => (
                      <div key={item._id} className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-primary)] pb-3">
                          <div className="flex flex-wrap items-center gap-2"><Pill tone="neutral">{formatDate(item.evaluationDate)}</Pill><Pill tone="brand">{item.period}</Pill><Pill tone={gradeTone(item.grade)}>{item.grade}</Pill></div>
                          <span className="text-[14px] font-bold text-[var(--text-primary)]">{item.score}/5 · {item.percentage}%</span>
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(item.parameters || []).map((parameter, index) => (
                            <div key={parameter._id || index} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-3">
                              <div className="flex items-center justify-between gap-2"><p className="text-[12px] font-semibold text-[var(--text-primary)]">{parameter.name}</p><span className="text-[11px] font-bold text-[var(--accent)]">{parameter.rating}/5</span></div>
                              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Weight {parameter.weight} {parameter.remarks ? `· ${parameter.remarks}` : ''}</p>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-2 text-[12px] text-[var(--text-secondary)] sm:grid-cols-2">
                          <p><span className="font-semibold text-[var(--text-primary)]">Remarks:</span> {item.remarks || '—'}</p>
                          <p><span className="font-semibold text-[var(--text-primary)]">Evaluator:</span> {item.evaluatorName || '—'}</p>
                          <p><span className="font-semibold text-[var(--text-primary)]">Strengths:</span> {item.strengths || '—'}</p>
                          <p><span className="font-semibold text-[var(--text-primary)]">Improvements:</span> {item.improvements || '—'}</p>
                          <p><span className="font-semibold text-[var(--text-primary)]">Goals:</span> {item.goals || '—'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <EmptyState icon={FileText} title="No evaluations to report" message="Create an evaluation for this person first." />}
              </div>
            ) : <EmptyState icon={FileText} title="Select a person" message="Choose a person type and person to generate the detailed report." />}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-4">
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Evaluation Criteria & Weights</h3>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Percentage = (Σ rating × weight) / (5 × Σ weight) × 100</p>
                </div>
                <button onClick={saveConfig} disabled={savingConfig} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50">{savingConfig ? 'Saving...' : 'Save Settings'}</button>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {[
                  ['teacherCriteria', 'Teaching Staff Criteria'],
                  ['employeeCriteria', 'Non-Teaching Staff Criteria'],
                ].map(([group, label]) => (
                  <div key={group} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-3">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-[12px] font-semibold text-[var(--text-primary)]">{label}</p>
                      <button onClick={() => addConfigRow(group, { name: '', weight: 1 })} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]"><Plus size={12} /> Add</button>
                    </div>
                    <div className="space-y-2">
                      {(configForm[group] || []).map((row, index) => (
                        <div key={index} className="grid grid-cols-[1fr,90px,auto] gap-2">
                          <input value={row.name} onChange={(event) => updateConfigRow(group, index, 'name', event.target.value)} className={inputClass} placeholder="Criterion" />
                          <input type="number" min="1" value={row.weight} onChange={(event) => updateConfigRow(group, index, 'weight', Number(event.target.value))} className={inputClass} title="Weight" />
                          <button onClick={() => removeConfigRow(group, index)} className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--border-primary)] text-[var(--danger-text)]"><Trash2 size={13} /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Grade Rules</h3>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Rules are matched from the highest minimum percentage downward.</p>
                </div>
                <button onClick={() => addConfigRow('gradeRules', { minPercentage: 0, grade: '' })} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent)]"><Plus size={12} /> Add Rule</button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(configForm.gradeRules || []).map((row, index) => (
                  <div key={index} className="grid grid-cols-[100px,1fr,auto] items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-2">
                    <input type="number" min="0" max="100" value={row.minPercentage} onChange={(event) => updateConfigRow('gradeRules', index, 'minPercentage', Number(event.target.value))} className={inputClass} title="Minimum percentage" />
                    <input value={row.grade} onChange={(event) => updateConfigRow('gradeRules', index, 'grade', event.target.value)} className={inputClass} placeholder="Grade" />
                    <button onClick={() => removeConfigRow('gradeRules', index)} className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--border-primary)] text-[var(--danger-text)]"><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end">
                <button onClick={saveConfig} disabled={savingConfig} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50">{savingConfig ? 'Saving...' : 'Save Settings'}</button>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
          <Field label="Search evaluations"><div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} className={`${inputClass} pl-9`} placeholder="Name, code or remarks" /></div></Field>
          <Field label="Month"><select value={month} onChange={(event) => setMonth(event.target.value)} className={inputClass}>{MONTHS.map((item) => <option key={item} value={item}>{item}</option>)}</select></Field>
          <Field label="Year"><input type="number" value={year} onChange={(event) => setYear(Number(event.target.value) || now.getFullYear())} className={inputClass} /></Field>
        </div>
      </div>

      <EmployeeModal open={employeeModal.open} employee={employeeModal.employee} onClose={() => setEmployeeModal({ open: false, employee: null })} onSubmit={saveEmployee} busy={busy} />
      <AppraisalModal
        open={appraisalModal.open}
        appraisal={appraisalModal.appraisal}
        person={appraisalModal.person}
        personType={appraisalModal.personType}
        templates={templates}
        config={config}
        onClose={() => setAppraisalModal({ open: false, appraisal: null, person: null, personType: 'Employee' })}
        onSubmit={saveAppraisal}
        busy={busy}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirm archive"
        message={deleteTarget?.kind === 'employee' ? `Archive ${deleteTarget.item.name}? The record can be restored later.` : 'Archive this evaluation?'}
        confirmLabel="Archive"
        busy={busy}
        onConfirm={deleteTarget?.kind === 'employee' ? archiveEmployee : archiveAppraisal}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
};

export default Appraisals;
