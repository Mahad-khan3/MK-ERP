import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { GraduationCap, LogOut, Lock, Wallet, BookOpen, Bell, UserRound, ShieldCheck } from 'lucide-react';

const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;

const RolePortal = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    axios.get('/api/account/dashboard')
      .then((res) => { if (active) setData(res.data); })
      .catch((error) => {
        if (active) {
          toast.error(error.response?.data?.message || 'Unable to load your portal');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const changePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    try {
      const res = await axios.post('/api/account/change-password', passwordForm);
      toast.success(res.data.message || 'Password changed');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="page-gradient flex min-h-screen items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  const account = data?.account || {};
  const school = data?.school || {};
  const roleLabel = account.roleLabel || 'User';
  const isStudentView = user?.role === 'parent';
  const card = (Icon, label, value, tone = 'text-[var(--accent)]') => (
    <div className="flex items-center gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 shadow-[var(--glass-shadow)]">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-input)] ${tone}`}><Icon size={20} /></span>
      <div className="min-w-0"><p className="truncate text-[11px] text-[var(--text-secondary)]">{label}</p><p className="truncate text-[17px] font-bold text-[var(--text-primary)]">{value}</p></div>
    </div>
  );

  return (
    <div className="page-gradient min-h-screen px-4 py-5 lg:px-8 lg:py-7">
      <div className="mx-auto max-w-[1180px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)]">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-white">
              <GraduationCap size={28} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">{roleLabel} Portal</p>
              <h1 className="text-[24px] font-bold text-[var(--text-primary)]">{school.schoolName || 'School'}</h1>
              <p className="text-[12px] text-[var(--text-secondary)]">Welcome, {account.name || user?.role}</p>
            </div>
          </div>
          <button onClick={doLogout} className="inline-flex items-center gap-2 rounded-full border border-[var(--border-primary)] bg-[var(--bg-input)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--danger-text)]">
            <LogOut size={15} /> Logout
          </button>
        </div>

        {account.mustChangePassword && (
          <div className="mb-5 rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-5 py-4 text-[13px] font-medium text-[var(--warning-text)]">
            Please change your temporary password before using the portal.
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {card(UserRound, 'Account', account.username || '—')}
          {card(ShieldCheck, 'Role', roleLabel)}
          {isStudentView ? card(Wallet, 'Pending Fees', money(data?.summary?.totalDue || 0), 'text-[var(--danger-text)]') : card(Bell, 'Active Notices', (data?.notices || []).length)}
          {isStudentView ? card(BookOpen, 'Average Marks', `${data?.summary?.averageMarks || 0}%`) : card(UserRound, 'Email', account.email || 'Not set')}
        </div>

        {isStudentView && (
          <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-[22px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <h2 className="mb-4 text-[16px] font-bold text-[var(--text-primary)]">My Profile</h2>
              {data?.student ? (
                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  {[
                    ['Name', data.student.name],
                    ['Student ID', data.student.studentId],
                    ['Class / Section', `${data.student.class || ''} ${data.student.section || ''}`.trim()],
                    ['Roll Number', data.student.rollNumber],
                    ['Father Name', data.student.fatherName],
                    ['Monthly Fee', money(data.student.monthlyFee)],
                    ['Total Paid', money(data?.summary?.totalPaid || 0)],
                    ['Status', data.student.status],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-[var(--bg-input)] px-3 py-2">
                      <dt className="text-[11px] text-[var(--text-secondary)]">{label}</dt>
                      <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">{value || '—'}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-[13px] text-[var(--text-secondary)]">No linked student profile is assigned to this account.</p>
              )}
            </section>

            <section className="rounded-[22px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <h2 className="mb-4 text-[16px] font-bold text-[var(--text-primary)]">Recent Fees</h2>
              <div className="space-y-2">
                {(data?.fees || []).slice(0, 6).map((fee) => (
                  <div key={fee._id} className="flex items-center justify-between rounded-xl bg-[var(--bg-input)] px-3 py-2 text-[12px]">
                    <span className="text-[var(--text-secondary)]">{fee.month} {fee.year}</span>
                    <span className="font-semibold text-[var(--text-primary)]">{money(fee.remainingAmount)} due</span>
                  </div>
                ))}
                {!(data?.fees || []).length && <p className="text-[13px] text-[var(--text-secondary)]">No fee records yet.</p>}
              </div>
            </section>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-[22px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
            <h2 className="mb-4 text-[16px] font-bold text-[var(--text-primary)]">Notices</h2>
            <div className="space-y-2">
              {(data?.notices || []).map((notice) => (
                <div key={notice._id} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2">
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">{notice.title}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{notice.category || 'General'}</p>
                </div>
              ))}
              {!(data?.notices || []).length && <p className="text-[13px] text-[var(--text-secondary)]">No active notices.</p>}
            </div>
          </section>

          <section className="rounded-[22px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
            <h2 className="mb-4 flex items-center gap-2 text-[16px] font-bold text-[var(--text-primary)]"><Lock size={17} /> Change Password</h2>
            <form onSubmit={changePassword} className="space-y-3">
              {[
                ['currentPassword', 'Current Password'],
                ['newPassword', 'New Password'],
                ['confirmPassword', 'Confirm New Password'],
              ].map(([key, label]) => (
                <label key={key} className="block">
                  <span className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">{label}</span>
                  <input type="password" required minLength={key === 'currentPassword' ? 1 : 8} value={passwordForm[key]} onChange={(e) => setPasswordForm({ ...passwordForm, [key]: e.target.value })} className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3.5 py-2.5 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
                </label>
              ))}
              <button type="submit" disabled={savingPassword} className="w-full rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-2.5 text-[13px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60">
                {savingPassword ? 'Saving...' : 'Update Password'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default RolePortal;
