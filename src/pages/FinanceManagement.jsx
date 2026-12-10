import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { downloadBlob, fetchAllPages } from '../lib/apiClient';
import DashboardLayout from '../components/DashboardLayout';
import { StatCard, Pill, ConfirmDialog, EmptyState } from '../components/teachers/ui';
import { FeeCollectionModal, TransactionModal } from '../components/finance/FinanceModals';
import {
  RefreshCw, Wallet, ArrowDownLeft, ArrowUpRight, History, FileText,
  Receipt, Download, Pencil, Trash2, Plus, Search, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle2, CalendarDays,
} from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '—');

const TABS = [
  { id: 'overview', label: 'Overview', icon: Wallet },
  { id: 'collection', label: 'Fee Collection', icon: ArrowDownLeft },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'transactions', label: 'Income & Expenses', icon: ArrowUpRight },
  { id: 'history', label: 'Fee History', icon: History },
  { id: 'reports', label: 'Reports', icon: FileText },
];

const FinanceManagement = () => {
  const now = new Date();
  const [month, setMonth] = useState(MONTHS[now.getMonth()]);
  const [year, setYear] = useState(now.getFullYear());
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);
  const [yearly, setYearly] = useState([]);
  const [pendingFees, setPendingFees] = useState([]);
  const [feeHistory, setFeeHistory] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [invoiceReport, setInvoiceReport] = useState(null);
  const [students, setStudents] = useState([]);
  const [feeConfig, setFeeConfig] = useState({ student: '', monthlyFee: '', feeDueDay: '' });
  const [vouchers, setVouchers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [feeSearch, setFeeSearch] = useState('');
  const [transactionSearch, setTransactionSearch] = useState('');
  const [transactionType, setTransactionType] = useState('all');
  const [feeModal, setFeeModal] = useState({ open: false, fee: null });
  const [transactionModal, setTransactionModal] = useState({ open: false, transaction: null, type: 'income' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [clearTarget, setClearTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [summaryRes, yearlyRes, pendingRes, historyRes, invoicesRes, invoiceReportRes, studentsRes, vouchersRes, transactionsRes] = await Promise.all([
        api.get('/api/finance/summary', { params: { month, year } }),
        api.get('/api/finance/yearly', { params: { year } }),
        api.get('/api/finance/fees/pending'),
        api.get('/api/finance/fees/history', { params: { limit: 500 } }),
        api.get('/api/invoices', { params: { month, year, limit: 500 } }),
        api.get('/api/invoices/reports/monthly', { params: { month, year } }),
        fetchAllPages('/api/students'),
        api.get('/api/finance/fees/vouchers', { params: { limit: 500 } }),
        api.get('/api/finance/transactions', { params: { limit: 500 } }),
      ]);
      setSummary(summaryRes.data || {});
      setYearly(yearlyRes.data?.months || []);
      setPendingFees(pendingRes.data || []);
      setFeeHistory(historyRes.data || []);
      setInvoices(invoicesRes.data || []);
      setInvoiceReport(invoiceReportRes.data || null);
      setStudents(studentsRes || []);
      setVouchers(vouchersRes.data || []);
      setTransactions(transactionsRes.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load finance data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [month, year]);

  const current = summary || {};
  const allTime = summary || {};

  const filteredPending = useMemo(() => {
    const needle = feeSearch.trim().toLowerCase();
    if (!needle) return pendingFees;
    return pendingFees.filter((fee) => `${fee.student?.name || ''} ${fee.student?.class || ''} ${fee.student?.section || ''} ${fee.voucherNumber || ''}`.toLowerCase().includes(needle));
  }, [pendingFees, feeSearch]);

  const filteredTransactions = useMemo(() => {
    const needle = transactionSearch.trim().toLowerCase();
    return transactions.filter((row) => {
      const matchesType = transactionType === 'all' || row.type === transactionType;
      const matchesText = !needle || `${row.title || ''} ${row.category || ''} ${row.referenceNumber || ''} ${row.voucherNumber || ''}`.toLowerCase().includes(needle);
      return matchesType && matchesText;
    });
  }, [transactions, transactionSearch, transactionType]);

  const collectFee = async (payload) => {
    setBusy(true);
    try {
      await api.post('/api/finance/fees/collect', payload);
      toast.success('Fee collected and voucher generated');
      setFeeModal({ open: false, fee: null });
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to collect fee');
    } finally {
      setBusy(false);
    }
  };

  const generateInvoices = async () => {
    setBusy(true);
    try {
      const res = await api.post('/api/invoices/generate-month', { month, year });
      toast.success(`${res.data?.created || 0} invoice(s) generated · ${res.data?.reused || 0} already existed`);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate invoices');
    } finally {
      setBusy(false);
    }
  };

  const saveFeeConfig = async () => {
    if (!feeConfig.student || !feeConfig.monthlyFee) return toast.error('Choose a student and enter the monthly fee');
    setBusy(true);
    try {
      await api.patch(`/api/invoices/student/${feeConfig.student}/fee`, {
        monthlyFee: Number(feeConfig.monthlyFee),
        feeDueDay: feeConfig.feeDueDay === '' ? undefined : Number(feeConfig.feeDueDay),
      });
      toast.success('Student fee configuration updated');
      setFeeConfig({ student: '', monthlyFee: '', feeDueDay: '' });
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update student fee');
    } finally {
      setBusy(false);
    }
  };

  const downloadInvoice = async (invoice, format) => {
    try {
      const res = await api.get(`/api/invoices/${invoice._id}/${format}`, { responseType: 'blob' });
      downloadBlob(res.data, `invoice-${invoice.invoiceNumber || invoice._id}.${format === 'pdf' ? 'pdf' : 'html'}`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download invoice');
    }
  };

  const clearDues = async () => {
    if (!clearTarget) return;
    setBusy(true);
    try {
      await api.post(`/api/fees/pay-all/${clearTarget.student?._id || clearTarget.student}`);
      toast.success('All pending dues cleared');
      setClearTarget(null);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to clear dues');
    } finally {
      setBusy(false);
    }
  };

  const saveTransaction = async (payload) => {
    setBusy(true);
    try {
      if (transactionModal.transaction?._id) {
        await api.put(`/api/finance/transactions/${transactionModal.transaction._id}`, payload);
        toast.success('Transaction updated');
      } else {
        await api.post('/api/finance/transactions', payload);
        toast.success('Transaction recorded');
      }
      setTransactionModal({ open: false, transaction: null, type: payload.type });
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save transaction');
    } finally {
      setBusy(false);
    }
  };

  const removeTransaction = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.delete(`/api/finance/transactions/${deleteTarget._id}`);
      toast.success('Transaction deleted');
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete transaction');
    } finally {
      setBusy(false);
    }
  };

  const downloadFeeVoucher = async (fee) => {
    try {
      const res = await api.get(`/api/finance/fees/${fee._id}/voucher`, { responseType: 'blob' });
      downloadBlob(res.data, `fee-voucher-${fee.voucherNumber || fee._id}.html`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download fee voucher');
    }
  };

  const downloadTransactionVoucher = async (transaction) => {
    try {
      const res = await api.get(`/api/finance/transactions/${transaction._id}/voucher`, { responseType: 'blob' });
      downloadBlob(res.data, `voucher-${transaction.voucherNumber || transaction._id}.html`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download voucher');
    }
  };

  const downloadReport = async (period) => {
    setBusy(true);
    try {
      const url = period === 'monthly'
        ? '/api/finance/reports/monthly/print'
        : '/api/finance/reports/yearly/print';
      const params = period === 'monthly' ? { month, year } : { year };
      const res = await api.get(url, { params, responseType: 'blob' });
      downloadBlob(res.data, `finance-${period}-${year}.html`);
      toast.success(`${period === 'monthly' ? 'Monthly' : 'Yearly'} report downloaded`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download report');
    } finally {
      setBusy(false);
    }
  };

  const statusPill = (status) => {
    if (status === 'Paid') return <Pill tone="success"><CheckCircle2 size={12} /> Paid</Pill>;
    if (status === 'Partially Paid') return <Pill tone="warning"><AlertTriangle size={12} /> Partial</Pill>;
    if (status === 'Overdue') return <Pill tone="danger">Overdue</Pill>;
    return <Pill tone="danger">Pending</Pill>;
  };

  return (
    <DashboardLayout>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Finance Management</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Fee collections, other income, salaries, expenses, vouchers and reports</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={month} onChange={(event) => setMonth(event.target.value)} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
            {MONTHS.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={year} onChange={(event) => setYear(Number(event.target.value))} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
            {[year - 1, year, year + 1].map((item) => <option key={item}>{item}</option>)}
          </select>
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <StatCard label="Total Income" value={money(current.totalIncome)} icon={TrendingUp} tone="text-[var(--success-text)]" />
        <StatCard label="Total Expenses" value={money(current.totalExpenses)} icon={TrendingDown} tone="text-[var(--danger-text)]" />
        <StatCard label="Net Revenue" value={money(current.netRevenue)} icon={Wallet} />
        <StatCard label="Fees Collected" value={money(current.feeIncome)} icon={ArrowDownLeft} tone="text-[var(--accent)]" />
        <StatCard label="Expected This Month" value={money(invoiceReport?.expectedRevenue)} icon={Receipt} />
        <StatCard label="Outstanding" value={money(invoiceReport?.outstandingBalance)} icon={AlertTriangle} tone="text-[var(--warning-text)]" />
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[12px] font-semibold transition ${tab === item.id ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Other Income" value={money(current.otherIncome)} icon={ArrowDownLeft} tone="text-[var(--success-text)]" />
                <StatCard label="Teacher Salaries" value={money(current.teacherExpenses)} icon={Wallet} tone="text-[var(--warning-text)]" />
                <StatCard label="Employee Salaries" value={money(current.employeeExpenses)} icon={Wallet} tone="text-[var(--danger-text)]" />
                <StatCard label="Other Expenses" value={money(current.otherExpenses)} icon={ArrowUpRight} tone="text-[var(--danger-text)]" />
                <StatCard label="Pending Fees" value={money(allTime.pendingFees)} icon={AlertTriangle} tone="text-[var(--warning-text)]" />
                <StatCard label="Monthly Fee Due" value={money(current.monthlyFeeDue)} icon={CalendarDays} />
                <StatCard label="Fee Records" value={(current.paidFeeCount || 0) + (current.unpaidFeeCount || 0) + (current.partialFeeCount || 0)} icon={Receipt} />
                <StatCard label="Transactions" value={current.transactionCount || 0} icon={History} />
              </div>
              <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[var(--text-primary)]">{year} Monthly Breakdown</h3>
                {yearly.length === 0 ? (
                  <EmptyState icon={FileText} title="No data for this year" message="Record fees or transactions to see the monthly breakdown." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-[12px]">
                      <thead>
                        <tr className="border-b border-[var(--border-primary)] text-left text-[var(--text-secondary)]">
                          <th className="py-3 pr-4">Month</th><th className="py-3 pr-4">Fee Income</th><th className="py-3 pr-4">Other Income</th><th className="py-3 pr-4">Expenses</th><th className="py-3">Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearly.map((row) => (
                          <tr key={row.month} className="border-b border-[var(--border-primary)]/50">
                            <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{row.month}</td>
                            <td className="py-3 pr-4 text-[var(--success-text)]">{money(row.feeIncome)}</td>
                            <td className="py-3 pr-4 text-[var(--text-primary)]">{money(row.otherIncome)}</td>
                            <td className="py-3 pr-4 text-[var(--danger-text)]">{money(row.totalExpenses)}</td>
                            <td className={`py-3 font-semibold ${row.netRevenue >= 0 ? 'text-[var(--success-text)]' : 'text-[var(--danger-text)]'}`}>{money(row.netRevenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'collection' && (
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)]">Pending Fee Collections</h3>
                  <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{filteredPending.length} records with remaining dues</p>
                </div>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input value={feeSearch} onChange={(event) => setFeeSearch(event.target.value)} placeholder="Search student or voucher" className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2 pl-9 pr-3 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                </div>
              </div>
              {filteredPending.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="No pending fees" message="All students are clear for the selected filters." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1080px] text-[12px]">
                    <thead>
                      <tr className="border-b border-[var(--border-primary)] text-left text-[var(--text-secondary)]">
                        {['Student', 'Period', 'Fee', 'Discount', 'Payable', 'Paid', 'Due', 'Voucher', 'Status', 'Actions'].map((heading) => <th key={heading} className="py-3 pr-3 font-medium">{heading}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPending.map((fee) => (
                        <tr key={fee._id} className="border-b border-[var(--border-primary)]/50">
                          <td className="py-3 pr-3"><p className="font-semibold text-[var(--text-primary)]">{fee.student?.name || '—'}</p><p className="text-[11px] text-[var(--text-secondary)]">{fee.student?.class || ''} {fee.student?.section || ''}</p></td>
                          <td className="py-3 pr-3 text-[var(--text-secondary)]">{fee.month} {fee.year}</td>
                          <td className="py-3 pr-3 text-[var(--text-primary)]">{money(fee.monthlyFee)}</td>
                          <td className="py-3 pr-3 text-[var(--warning-text)]">{money(fee.discountAmount)}</td>
                          <td className="py-3 pr-3 text-[var(--text-primary)]">{money(fee.payableAmount ?? fee.monthlyFee)}</td>
                          <td className="py-3 pr-3 text-[var(--success-text)]">{money(fee.paidAmount)}</td>
                          <td className="py-3 pr-3 font-semibold text-[var(--danger-text)]">{money(fee.remainingAmount)}</td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">{fee.voucherNumber || '—'}</td>
                          <td className="py-3 pr-3">{statusPill(fee.paymentStatus)}</td>
                          <td className="py-3">
                            <div className="flex gap-2">
                              <button onClick={() => setFeeModal({ open: true, fee })} className="rounded-lg bg-[var(--accent-light)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent)] transition hover:opacity-80">Collect</button>
                              <button onClick={() => downloadFeeVoucher(fee)} title="Download voucher" className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Download size={14} /></button>
                              <button onClick={() => setClearTarget(fee)} className="rounded-lg border border-[var(--border-primary)] px-2 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--success-text)] hover:text-[var(--success-text)]">Clear all</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'invoices' && (
            <div className="space-y-4">
              <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-bold text-[var(--text-primary)]">Monthly Invoices · {month} {year}</h3>
                    <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Generation is idempotent · existing invoices are never duplicated</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => downloadReport('monthly')} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:opacity-50"><Download size={14} /> Report</button>
                    <button onClick={generateInvoices} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"><Plus size={14} /> {busy ? 'Working...' : 'Generate invoices'}</button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard label="Invoices" value={invoiceReport?.totalInvoices || 0} icon={FileText} />
                  <StatCard label="Expected Revenue" value={money(invoiceReport?.expectedRevenue)} icon={TrendingUp} tone="text-[var(--accent)]" />
                  <StatCard label="Collected" value={money(invoiceReport?.collectedRevenue)} icon={CheckCircle2} tone="text-[var(--success-text)]" />
                  <StatCard label="Outstanding" value={money(invoiceReport?.outstandingBalance)} icon={AlertTriangle} tone="text-[var(--warning-text)]" />
                </div>
              </div>

              <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[var(--text-primary)]">Student Monthly Fee Configuration</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <select value={feeConfig.student} onChange={(event) => {
                    const student = students.find((item) => item._id === event.target.value);
                    setFeeConfig({ student: event.target.value, monthlyFee: String(student?.monthlyFee || ''), feeDueDay: String(student?.feeDueDay || '') });
                  }} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
                    <option value="">Select student</option>
                    {students.map((student) => <option key={student._id} value={student._id}>{student.name} · {student.class || '—'}</option>)}
                  </select>
                  <input type="number" min="0" placeholder="Monthly fee" value={feeConfig.monthlyFee} onChange={(event) => setFeeConfig({ ...feeConfig, monthlyFee: event.target.value })} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                  <input type="number" min="1" max="28" placeholder="Due day (1-28)" value={feeConfig.feeDueDay} onChange={(event) => setFeeConfig({ ...feeConfig, feeDueDay: event.target.value })} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                  <button onClick={saveFeeConfig} disabled={busy} className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] px-3 py-2 text-[12px] font-semibold text-[var(--accent)] disabled:opacity-50">Save configuration</button>
                </div>
              </div>

              <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[var(--text-primary)]">Invoice Records</h3>
                {invoices.length === 0 ? (
                  <EmptyState icon={FileText} title="No invoices yet" message="Generate invoices for the selected month to see them here." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1180px] text-[12px]">
                      <thead>
                        <tr className="border-b border-[var(--border-primary)] text-left text-[var(--text-secondary)]">
                          {['Invoice', 'Student', 'Period', 'Due Date', 'Payable', 'Paid', 'Balance', 'Status', 'Actions'].map((heading) => <th key={heading} className="py-3 pr-3 font-medium">{heading}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {invoices.map((invoice) => (
                          <tr key={invoice._id} className="border-b border-[var(--border-primary)]/50">
                            <td className="py-3 pr-3 font-mono text-[11px] text-[var(--text-primary)]">{invoice.invoiceNumber || '—'}</td>
                            <td className="py-3 pr-3"><p className="font-semibold text-[var(--text-primary)]">{invoice.student?.name || '—'}</p><p className="text-[11px] text-[var(--text-secondary)]">{invoice.student?.class || ''} {invoice.student?.section || ''}</p></td>
                            <td className="py-3 pr-3 text-[var(--text-secondary)]">{invoice.month} {invoice.year}</td>
                            <td className="py-3 pr-3 text-[var(--text-secondary)]">{formatDate(invoice.dueDate)}</td>
                            <td className="py-3 pr-3 text-[var(--text-primary)]">{money(invoice.payableAmount)}</td>
                            <td className="py-3 pr-3 text-[var(--success-text)]">{money(invoice.paidAmount)}</td>
                            <td className="py-3 pr-3 font-semibold text-[var(--danger-text)]">{money(invoice.balanceAmount ?? invoice.remainingAmount)}</td>
                            <td className="py-3 pr-3">{statusPill(invoice.paymentStatus)}</td>
                            <td className="py-3">
                              <div className="flex gap-2">
                                <button onClick={() => setFeeModal({ open: true, fee: {
                                  _id: invoice.feeHistory || invoice._id,
                                  student: invoice.student,
                                  month: invoice.month,
                                  year: invoice.year,
                                  monthlyFee: invoice.monthlyFee,
                                  discountAmount: invoice.discountAmount,
                                  payableAmount: invoice.payableAmount,
                                  paidAmount: invoice.paidAmount,
                                  remainingAmount: invoice.balanceAmount ?? invoice.remainingAmount,
                                  paymentStatus: invoice.paymentStatus,
                                  voucherNumber: invoice.voucherNumber,
                                } })} disabled={(invoice.balanceAmount ?? invoice.remainingAmount) <= 0} className="rounded-lg bg-[var(--accent-light)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent)] transition hover:opacity-80 disabled:opacity-40">Collect</button>
                                <button onClick={() => downloadInvoice(invoice, 'html')} title="Download invoice" className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Download size={14} /></button>
                                <button onClick={() => downloadInvoice(invoice, 'pdf')} title="Download PDF" className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><FileText size={14} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'transactions' && (
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)]">Other Income & Expenses</h3>
                  <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Teacher salary expenses come from salary records</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={transactionType} onChange={(event) => setTransactionType(event.target.value)} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
                    <option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option>
                  </select>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input value={transactionSearch} onChange={(event) => setTransactionSearch(event.target.value)} placeholder="Search transactions" className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2 pl-9 pr-3 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                  </div>
                  <button onClick={() => setTransactionModal({ open: true, transaction: { type: 'income' }, type: 'income' })} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-3 py-2 text-[12px] font-semibold text-white"><Plus size={14} /> Income</button>
                  <button onClick={() => setTransactionModal({ open: true, transaction: { type: 'expense' }, type: 'expense' })} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><Plus size={14} /> Expense</button>
                </div>
              </div>
              {filteredTransactions.length === 0 ? (
                <EmptyState icon={Wallet} title="No transactions" message="Add other income or an expense to see it here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1040px] text-[12px]">
                    <thead>
                      <tr className="border-b border-[var(--border-primary)] text-left text-[var(--text-secondary)]">
                        {['Date', 'Voucher', 'Type', 'Category', 'Title', 'Reference', 'Amount', 'Actions'].map((heading) => <th key={heading} className="py-3 pr-3 font-medium">{heading}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTransactions.map((row) => (
                        <tr key={row._id} className="border-b border-[var(--border-primary)]/50">
                          <td className="py-3 pr-3 text-[var(--text-secondary)]">{formatDate(row.transactionDate)}</td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-[var(--text-primary)]">{row.voucherNumber || '—'}</td>
                          <td className="py-3 pr-3">{row.type === 'income' ? <Pill tone="success"><ArrowDownLeft size={12} /> Income</Pill> : <Pill tone="danger"><ArrowUpRight size={12} /> Expense</Pill>}</td>
                          <td className="py-3 pr-3 text-[var(--text-secondary)]">{row.category}</td>
                          <td className="py-3 pr-3 font-semibold text-[var(--text-primary)]">{row.title}</td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">{row.referenceNumber || '—'}</td>
                          <td className={`py-3 pr-3 font-semibold ${row.type === 'income' ? 'text-[var(--success-text)]' : 'text-[var(--danger-text)]'}`}>{row.type === 'income' ? '+' : '-'}{money(row.amount)}</td>
                          <td className="py-3">
                            <div className="flex gap-2">
                              <button onClick={() => downloadTransactionVoucher(row)} title="Download voucher" className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Download size={14} /></button>
                              <button onClick={() => setTransactionModal({ open: true, transaction: row, type: row.type })} title="Edit" className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Pencil size={14} /></button>
                              <button onClick={() => setDeleteTarget(row)} title="Delete" className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--danger-text)] hover:text-[var(--danger-text)]"><Trash2 size={14} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)]">Fee History & Vouchers</h3>
                  <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{feeHistory.length} fee records · {vouchers.length} vouchers</p>
                </div>
              </div>
              {feeHistory.length === 0 ? (
                <EmptyState icon={Receipt} title="No fee history" message="Collected fees will appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1060px] text-[12px]">
                    <thead>
                      <tr className="border-b border-[var(--border-primary)] text-left text-[var(--text-secondary)]">
                        {['Student', 'Period', 'Fee', 'Discount', 'Payable', 'Paid', 'Due', 'Method', 'Voucher', 'Receipt', 'Status', 'Download'].map((heading) => <th key={heading} className="py-3 pr-3 font-medium">{heading}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {feeHistory.map((fee) => (
                        <tr key={fee._id} className="border-b border-[var(--border-primary)]/50">
                          <td className="py-3 pr-3 font-semibold text-[var(--text-primary)]">{fee.student?.name || '—'}</td>
                          <td className="py-3 pr-3 text-[var(--text-secondary)]">{fee.month} {fee.year}</td>
                          <td className="py-3 pr-3 text-[var(--text-primary)]">{money(fee.monthlyFee)}</td>
                          <td className="py-3 pr-3 text-[var(--warning-text)]">{money(fee.discountAmount)}</td>
                          <td className="py-3 pr-3 text-[var(--text-primary)]">{money(fee.payableAmount ?? fee.monthlyFee)}</td>
                          <td className="py-3 pr-3 text-[var(--success-text)]">{money(fee.paidAmount)}</td>
                          <td className="py-3 pr-3 text-[var(--danger-text)]">{money(fee.remainingAmount)}</td>
                          <td className="py-3 pr-3 text-[var(--text-secondary)]">{fee.paymentMethod || '—'}</td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">{fee.voucherNumber || '—'}</td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">{fee.receiptNumber || '—'}</td>
                          <td className="py-3 pr-3">{statusPill(fee.paymentStatus)}</td>
                          <td className="py-3"><button onClick={() => downloadFeeVoucher(fee)} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Download size={14} /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)]">Monthly Finance Report</h3>
                  <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{month} {year} · fee income, other income, expenses and net revenue</p>
                  <button onClick={() => downloadReport('monthly')} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"><Download size={14} /> Download printable report</button>
                </div>
                <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)]">Yearly Finance Report</h3>
                  <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{year} · month-by-month income, expenses and net revenue</p>
                  <button onClick={() => downloadReport('yearly')} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-4 py-2 text-[12px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:opacity-50"><Download size={14} /> Download printable report</button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard label="Fee Income" value={money(current.feeIncome)} icon={ArrowDownLeft} tone="text-[var(--success-text)]" />
                <StatCard label="Total Income" value={money(current.totalIncome)} icon={TrendingUp} tone="text-[var(--accent)]" />
                <StatCard label="Net Revenue" value={money(current.netRevenue)} icon={Wallet} tone={(current.netRevenue || 0) >= 0 ? 'text-[var(--success-text)]' : 'text-[var(--danger-text)]'} />
              </div>
            </div>
          )}
        </>
      )}

      <FeeCollectionModal open={feeModal.open} fee={feeModal.fee} busy={busy} onClose={() => setFeeModal({ open: false, fee: null })} onSubmit={collectFee} />
      <TransactionModal open={transactionModal.open} transaction={transactionModal.transaction} initialType={transactionModal.type} busy={busy} onClose={() => setTransactionModal({ open: false, transaction: null, type: 'income' })} onSubmit={saveTransaction} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete transaction?"
        message={`This will remove "${deleteTarget?.title || ''}" from your finance records.`}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={removeTransaction}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        open={Boolean(clearTarget)}
        title="Clear all pending dues?"
        message={`All pending fee records for ${clearTarget?.student?.name || 'this student'} will be marked as paid.`}
        confirmLabel="Clear dues"
        busy={busy}
        onConfirm={clearDues}
        onCancel={() => setClearTarget(null)}
      />
    </DashboardLayout>
  );
};

export default FinanceManagement;
