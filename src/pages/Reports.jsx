import { useState, useEffect } from 'react';
import axios from 'axios';
import DashboardLayout from '../components/DashboardLayout';
import { BarChart3, FileDown, Printer, Save, GraduationCap, CheckCircle2, Clock3, TrendingUp, TrendingDown } from 'lucide-react';
import { downloadBlob } from '../lib/apiClient';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const Reports = () => {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(months[now.getMonth()]);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [analytics, setAnalytics] = useState(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    fetchData();
  }, [selectedMonth, selectedYear]);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`/api/dashboard/reports?month=${selectedMonth}&year=${selectedYear}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to fetch reports:', err);
    }
  };

  const reportQuery = `month=${encodeURIComponent(selectedMonth)}&year=${selectedYear}`;

  const saveSnapshot = async () => {
    setWorking(true);
    try {
      await axios.post('/api/dashboard/save-history', {
        month: months.indexOf(selectedMonth) + 1,
        year: selectedYear,
      });
      await fetchData();
      alert('Snapshot saved successfully');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save snapshot');
    } finally {
      setWorking(false);
    }
  };

  const downloadPdf = async () => {
    setWorking(true);
    try {
      const res = await axios.get(`/api/dashboard/reports/pdf?${reportQuery}`, { responseType: 'blob' });
      downloadBlob(res.data, `monthly-report-${selectedMonth}-${selectedYear}.pdf`);
    } catch (err) {
      console.error('Failed to download PDF report:', err);
      alert('Failed to download PDF report');
    } finally {
      setWorking(false);
    }
  };

  const printReport = async () => {
    setWorking(true);
    try {
      const res = await axios.get(`/api/dashboard/reports/print?${reportQuery}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/html' }));
      const printWindow = window.open(url, '_blank');
      if (!printWindow) alert('Allow pop-ups to print the report.');
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error('Failed to open printable report:', err);
      alert('Failed to open printable report');
    } finally {
      setWorking(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Reports</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Monthly revenue, teacher salaries, collections and saved snapshots</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none">
            {months.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none">
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button onClick={downloadPdf} disabled={working}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
            <FileDown size={17} /> Download PDF
          </button>
          <button onClick={printReport} disabled={working}
            className="flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:opacity-50">
            <Printer size={17} /> Print
          </button>
          <button onClick={saveSnapshot} disabled={working}
            className="flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:opacity-50">
            <Save size={17} /> Save snapshot
          </button>
        </div>
      </div>

      {/* Revenue Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/20 flex items-center justify-center">
              <BarChart3 size={20} className="text-[var(--accent)]" />
            </div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Expected Revenue</p>
              <p className="text-2xl font-bold text-[var(--text-primary)]">PKR {(analytics?.expectedRevenue || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Total monthly fees of {analytics?.totalStudents || 0} active students</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--success-bg)] flex items-center justify-center">
              <BarChart3 size={20} className="text-[var(--success-text)]" />
            </div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Generated Revenue</p>
              <p className="text-2xl font-bold text-[var(--success-text)]">PKR {(analytics?.generatedRevenue || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Fees collected in {selectedMonth}</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--danger-bg)] flex items-center justify-center">
              <BarChart3 size={20} className="text-[var(--danger-text)]" />
            </div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Remaining Revenue</p>
              <p className="text-2xl font-bold text-[var(--danger-text)]">PKR {(analytics?.remainingRevenue || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Pending collection for {selectedMonth}</p>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-light)] flex items-center justify-center"><GraduationCap size={20} className="text-[var(--accent)]" /></div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Teacher Salaries</p>
              <p className="text-xl font-bold text-[var(--text-primary)]">PKR {(analytics?.totalTeacherSalaries || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">{analytics?.totalTeachers || 0} active teachers in {selectedMonth}</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--success-bg)] flex items-center justify-center"><CheckCircle2 size={20} className="text-[var(--success-text)]" /></div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Paid Salaries</p>
              <p className="text-xl font-bold text-[var(--success-text)]">PKR {(analytics?.paidTeacherSalaries || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Salary paid in {selectedMonth}</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--warning-bg)] flex items-center justify-center"><Clock3 size={20} className="text-[var(--warning-text)]" /></div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Pending Salaries</p>
              <p className="text-xl font-bold text-[var(--warning-text)]">PKR {(analytics?.remainingTeacherSalaries || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">All-time dues: PKR {(analytics?.totalPendingSalaries || 0).toLocaleString()}</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--danger-bg)] flex items-center justify-center"><TrendingUp size={20} className="text-[var(--danger-text)]" /></div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Net Revenue</p>
              <p className={`text-xl font-bold ${(analytics?.netRevenue || 0) >= 0 ? 'text-[var(--success-text)]' : 'text-[var(--danger-text)]'}`}>PKR {(analytics?.netRevenue || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Total income minus total expenses</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--success-bg)] flex items-center justify-center"><TrendingUp size={20} className="text-[var(--success-text)]" /></div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Total Income</p>
              <p className="text-xl font-bold text-[var(--success-text)]">PKR {(analytics?.totalIncome || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Fees plus other income</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--danger-bg)] flex items-center justify-center"><TrendingDown size={20} className="text-[var(--danger-text)]" /></div>
            <div>
              <p className="text-[var(--text-secondary)] text-sm">Total Expenses</p>
              <p className="text-xl font-bold text-[var(--danger-text)]">PKR {(analytics?.totalExpenses || 0).toLocaleString()}</p>
            </div>
          </div>
          <p className="text-[var(--text-secondary)] text-xs">Salaries and other expenses</p>
        </div>
      </div>

      {analytics?.history?.length > 0 && (
        <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-6">
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-4">Historical Data (Last 6 Months)</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-[var(--border-primary)]">
                  {['Month', 'Students', 'Teachers', 'Expected', 'Collected', 'Pending', 'Income', 'Expenses', 'Salaries', 'Salary Paid', 'Net'].map((heading) => (
                    <th key={heading} className="text-left py-3 px-4 text-[var(--text-secondary)] font-medium">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {analytics.history.map((h, i) => (
                  <tr key={i} className="border-b border-[var(--border-primary)]/50 hover:bg-[var(--bg-hover)]">
                    <td className="py-3 px-4 text-[var(--text-primary)] font-medium">{['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][h.month]} {h.year}</td>
                    <td className="py-3 px-4 text-[var(--text-primary)]">{h.totalStudents}</td>
                    <td className="py-3 px-4 text-[var(--text-primary)]">{h.totalTeachers || 0}</td>
                    <td className="py-3 px-4 text-[var(--text-primary)]">PKR {h.expectedRevenue?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-[var(--success-text)]">PKR {h.collectedFees?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-[var(--danger-text)]">PKR {h.pendingDues?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-[var(--success-text)]">PKR {(h.totalIncome || 0).toLocaleString()}</td>
                    <td className="py-3 px-4 text-[var(--danger-text)]">PKR {(h.totalExpenses || 0).toLocaleString()}</td>
                    <td className="py-3 px-4 text-[var(--text-primary)]">PKR {(h.totalTeacherSalaries || 0).toLocaleString()}</td>
                    <td className="py-3 px-4 text-[var(--success-text)]">PKR {(h.paidTeacherSalaries || 0).toLocaleString()}</td>
                    <td className={`py-3 px-4 font-semibold ${(h.netRevenue || 0) >= 0 ? 'text-[var(--success-text)]' : 'text-[var(--danger-text)]'}`}>PKR {(h.netRevenue || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default Reports;
