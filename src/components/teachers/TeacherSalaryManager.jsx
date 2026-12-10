import { useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Wallet, Search, X, Receipt, Pencil, RotateCcw, Download } from 'lucide-react';
import { Modal, Field, Pill, inputClass, EmptyState } from './ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

const statusTone = (status) => status === 'Paid' ? 'success' : status === 'Partially Paid' ? 'warning' : 'danger';
const payeeName = (record) => record.payee?.name || record.payeeName || record.teacher?.name;

const TeacherSalaryManager = ({ teachers = [], salaries = [], onRefresh }) => {
  const [filters, setFilters] = useState({ teacher: '', month: '', year: '', status: '' });
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [paidAmount, setPaidAmount] = useState('');

  const teacherMap = useMemo(() => {
    const map = {};
    teachers.forEach((teacher) => { map[teacher._id] = teacher; });
    return map;
  }, [teachers]);

  const filtered = useMemo(() => salaries.filter((salary) => {
    const teacherId = String(salary.teacher?._id || salary.teacher || salary.payee?.id || '');
    const teacher = teacherMap[teacherId];
    const name = payeeName(salary) || teacher?.name || '';
    const term = search.trim().toLowerCase();
    return (!term || name.toLowerCase().includes(term) || String(salary.receiptNumber || '').toLowerCase().includes(term))
      && (!filters.teacher || teacherId === filters.teacher)
      && (!filters.month || salary.month === filters.month)
      && (!filters.year || String(salary.year) === String(filters.year))
      && (!filters.status || salary.paymentStatus === filters.status);
  }), [salaries, search, filters, teacherMap]);

  const totals = useMemo(() => filtered.reduce((acc, salary) => ({
    salary: acc.salary + (Number(salary.monthlySalary) || 0),
    paid: acc.paid + (Number(salary.paidAmount) || 0),
    due: acc.due + (Number(salary.remainingAmount) || 0),
  }), { salary: 0, paid: 0, due: 0 }), [filtered]);

  const run = async (task, message) => {
    setBusy(true);
    try {
      await task();
      toast.success(message);
      await onRefresh();
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Action failed');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (salary) => {
    setEditing(salary);
    setPaidAmount(String(salary.paidAmount ?? 0));
  };

  const savePayment = async () => {
    if (!editing) return;
    const ok = await run(() => axios.put(`/api/salaries/${editing._id}`, { paidAmount: Number(paidAmount) }, { headers: authHeaders() }), 'Salary record updated');
    if (ok) setEditing(null);
  };

  const downloadReceipt = async (url, filename) => {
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
      toast.error('Unable to download receipt');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setFilters({ teacher: '', month: '', year: '', status: '' });
  };

  const years = Array.from(new Set(salaries.map((salary) => Number(salary.year)).filter(Boolean))).sort((a, b) => b - a);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4"><p className="text-[11px] text-[var(--text-secondary)]">Records</p><p className="text-[18px] font-bold text-[var(--text-primary)]">{filtered.length}</p></div>
        <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4"><p className="text-[11px] text-[var(--text-secondary)]">Recorded Salary</p><p className="text-[18px] font-bold text-[var(--text-primary)]">{money(totals.salary)}</p></div>
        <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4"><p className="text-[11px] text-[var(--text-secondary)]">Paid</p><p className="text-[18px] font-bold text-[var(--success-text)]">{money(totals.paid)}</p></div>
        <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4"><p className="text-[11px] text-[var(--text-secondary)]">Pending</p><p className="text-[18px] font-bold text-[var(--danger-text)]">{money(totals.due)}</p></div>
      </div>

      <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search teacher or receipt..." className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2.5 pl-10 pr-4 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={filters.teacher} onChange={(event) => setFilters({ ...filters, teacher: event.target.value })} className="min-w-[140px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">All Teachers</option>
              {teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name}</option>)}
            </select>
            <select value={filters.month} onChange={(event) => setFilters({ ...filters, month: event.target.value })} className="min-w-[120px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">All Months</option>
              {MONTHS.map((month) => <option key={month}>{month}</option>)}
            </select>
            <select value={filters.year} onChange={(event) => setFilters({ ...filters, year: event.target.value })} className="min-w-[100px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">All Years</option>
              {years.map((year) => <option key={year}>{year}</option>)}
            </select>
            <select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })} className="min-w-[130px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">All Status</option>
              {['Paid', 'Partially Paid', 'Unpaid'].map((status) => <option key={status}>{status}</option>)}
            </select>
            {(search || Object.values(filters).some(Boolean)) && (
              <button onClick={clearFilters} className="inline-flex items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--danger-text)]"><X size={14} /> Clear</button>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Wallet} title="No salary records" message="Salary payments recorded for teachers will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]">
          <table className="w-full min-w-[950px] text-[12px]">
            <thead>
              <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-input)]/60 text-[var(--text-secondary)]">
                {['Payee', 'Month', 'Monthly Salary', 'Paid', 'Due', 'Status', 'Receipt', 'Actions'].map((heading) => (
                  <th key={heading} className="whitespace-nowrap px-4 py-3 text-left font-semibold">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((salary) => {
                const teacherId = String(salary.teacher?._id || salary.teacher || salary.payee?.id || '');
                const teacher = teacherMap[teacherId];
                return (
                  <tr key={salary._id} className="border-b border-[var(--border-primary)]/60 transition hover:bg-[var(--bg-hover)]">
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{payeeName(salary) || 'Unknown teacher'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{salary.month} {salary.year}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--text-primary)]">{money(salary.monthlySalary)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--success-text)]">{money(salary.paidAmount)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--danger-text)]">{money(salary.remainingAmount)}</td>
                    <td className="px-4 py-3"><Pill tone={statusTone(salary.paymentStatus)}>{salary.paymentStatus}</Pill></td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--text-muted)]">{salary.receiptNumber ? `#${String(salary.receiptNumber).slice(0, 10)}` : '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {salary.paymentStatus === 'Paid' && (
                          <button onClick={() => downloadReceipt(`/api/fees/salary/receipt/month/${salary._id}`, `salary-receipt-${salary.receiptNumber || salary._id}.html`)} title="Download receipt" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><Receipt size={14} /></button>
                        )}
                        <button onClick={() => openEdit(salary)} title="Edit payment" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><Pencil size={14} /></button>
                        {salary.paidAmount > 0 && (
                          <button onClick={() => run(() => axios.put(`/api/salaries/${salary._id}`, { paidAmount: 0 }, { headers: authHeaders() }), 'Salary record marked as unpaid')} disabled={busy} title="Mark unpaid" className="rounded-lg bg-[var(--danger-bg)] p-2 text-[var(--danger-text)] transition hover:opacity-75"><RotateCcw size={14} /></button>
                        )}
                          <button onClick={() => downloadReceipt(`/api/fees/salary/receipt/${teacherId}`, `${String(payeeName(salary) || 'teacher').replace(/\s+/g, '-')}-salary-statement.html`)} title="Download full statement" className="rounded-lg bg-[var(--bg-input)] p-2 text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><Download size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Salary Payment"
        subtitle={`${editing ? payeeName(editing) || '' : ''} · ${editing?.month || ''} ${editing?.year || ''}`}
        icon={Wallet}
        width="max-w-md"
      >
        <Field label={`Paid Amount (PKR) · Monthly Salary ${money(editing?.monthlySalary)}`}>
          <input type="number" min="0" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} className={inputClass} />
        </Field>
        <div className="mt-5 flex justify-end gap-3">
          <button onClick={() => setEditing(null)} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={savePayment} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50">Save Payment</button>
        </div>
      </Modal>
    </div>
  );
};

export default TeacherSalaryManager;
