import { useEffect, useState } from 'react';
import axios from 'axios';
import DashboardLayout from '../components/DashboardLayout';
import {
  Calendar, Printer, RefreshCw, ShieldCheck, GraduationCap, Wallet,
  UserPlus, AlertTriangle,
} from 'lucide-react';
import { AdminDashboard, PrincipalDashboard, AccountantDashboard, ReceptionistDashboard } from '../components/dashboard/RoleViews';

const ROLES = [
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
  { id: 'principal', label: 'Principal', icon: GraduationCap },
  { id: 'accountant', label: 'Accountant', icon: Wallet },
  { id: 'receptionist', label: 'Receptionist', icon: UserPlus },
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

const SchoolDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [role, setRole] = useState(() => {
    const saved = localStorage.getItem('erp-dashboard-role');
    return ROLES.some((item) => item.id === saved) ? saved : 'admin';
  });
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const fetchOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/dashboard/overview', {
        params: { month: selectedMonth, year: selectedYear },
        headers: authHeaders(),
      });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOverview(); }, [selectedMonth, selectedYear]);

  const changeRole = (nextRole) => {
    setRole(nextRole);
    localStorage.setItem('erp-dashboard-role', nextRole);
  };

  const renderRole = () => {
    const props = { data, permissions: data?.permissions };
    if (role === 'principal') return <PrincipalDashboard {...props} />;
    if (role === 'accountant') return <AccountantDashboard {...props} />;
    if (role === 'receptionist') return <ReceptionistDashboard {...props} />;
    return <AdminDashboard {...props} />;
  };

  const activeRole = ROLES.find((item) => item.id === role) || ROLES[0];
  const ActiveIcon = activeRole.icon;
  const yearOptions = [selectedYear - 1, selectedYear, selectedYear + 1];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="print-only hidden print:block mb-4 text-center">
          <h1 className="text-2xl font-bold text-[#1E1B4B]">{activeRole.label} Dashboard - {MONTHS[selectedMonth - 1]} {selectedYear}</h1>
          <p className="text-sm text-[#6B7280]">Printed on {new Date().toLocaleDateString()}</p>
        </div>

        <section className="glass-card relative overflow-hidden rounded-[24px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)] sm:p-6">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[var(--accent-light)] blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-white shadow-[0_8px_18px_rgba(124,58,237,0.35)]">
                <ActiveIcon size={22} />
              </span>
              <div>
                <h1 className="text-[22px] font-bold leading-tight text-[var(--text-primary)]">{activeRole.label} Dashboard</h1>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Role-aware overview of admissions, academics, finance and operations</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3 py-2">
                <Calendar size={15} className="text-[var(--accent)]" />
                <select value={selectedMonth} onChange={(event) => setSelectedMonth(Number(event.target.value))} className="bg-transparent text-[12px] font-medium text-[var(--text-primary)] outline-none">
                  {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                </select>
                <select value={selectedYear} onChange={(event) => setSelectedYear(Number(event.target.value))} className="bg-transparent text-[12px] font-medium text-[var(--text-primary)] outline-none">
                  {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </div>
              <button onClick={fetchOverview} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-primary)] px-3 py-2 text-[12px] font-semibold text-[var(--text-secondary)]"><RefreshCw size={14} /> Refresh</button>
              <button onClick={() => window.print()} className="btn-dark ripple-btn inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-semibold"><Printer size={14} /> Print</button>
            </div>
          </div>

          <div className="relative mt-5 flex flex-wrap items-center gap-2 no-print">
            <span className="mr-1 text-[11px] font-medium text-[var(--text-secondary)]">View as</span>
            {ROLES.map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} onClick={() => changeRole(item.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${role === item.id ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-[var(--border-primary)] bg-[var(--bg-input)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                  <Icon size={12} /> {item.label}
                </button>
              );
            })}
          </div>

        </section>

        {error ? (
          <section className="glass-card flex items-center gap-3 rounded-[20px] border border-[var(--danger-border)] bg-[var(--danger-bg)]/50 p-4 text-[12px] text-[var(--danger-text)]">
            <AlertTriangle size={16} /> {error}
            <button onClick={fetchOverview} className="ml-auto font-semibold underline">Retry</button>
          </section>
        ) : null}

        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-[110px] animate-pulse rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]" />)}
          </div>
        ) : data ? renderRole() : null}
      </div>
    </DashboardLayout>
  );
};

export default SchoolDashboard;
