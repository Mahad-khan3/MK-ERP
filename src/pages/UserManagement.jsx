import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/DashboardLayout';
import { Field, Modal, Pill, inputClass } from '../components/students/ui';
import { Plus, UserCog, KeyRound, Trash2, RefreshCw } from 'lucide-react';
import { fetchAllPages } from '../lib/apiClient';

const ROLES = [
  ['employee', 'Employee'],
  ['parent', 'Parent'],
  ['principal', 'Principal'],
  ['accountant', 'Accountant'],
  ['receptionist', 'Receptionist'],
];

const blankForm = {
  name: '',
  role: 'employee',
  username: '',
  email: '',
  phone: '',
  password: '',
  linkedModel: '',
  linkedId: '',
};

const UserManagement = () => {
  const [data, setData] = useState({ primaryAdmin: null, users: [] });
  const [students, setStudents] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [formOpen, setFormOpen] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, studentsRes, employeesRes] = await Promise.all([
        axios.get('/api/users'),
        fetchAllPages('/api/students'),
        axios.get('/api/appraisals/employees').catch(() => ({ data: [] })),
      ]);
      setData(usersRes.data || { primaryAdmin: null, users: [] });
      setStudents(studentsRes || []);
      setEmployees(Array.isArray(employeesRes.data) ? employeesRes.data : employeesRes.data?.employees || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load user accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const linkedOptions = form.linkedModel === 'Student'
    ? students.map((item) => ({ id: item._id, label: `${item.name} · ${item.studentId || 'ID pending'}` }))
    : form.linkedModel === 'Employee'
      ? employees.map((item) => ({ id: item._id, label: `${item.name} · ${item.employeeId || ''}` }))
      : [];

  const createAccount = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await axios.post('/api/users', form);
      setCredentials(res.data.credentials);
      setFormOpen(false);
      setForm(blankForm);
      toast.success(res.data.message || 'Account created');
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to create account');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (user) => {
    setBusy(true);
    try {
      const res = await axios.post(`/api/users/${user.id}/reset-password`);
      setCredentials(res.data.credentials);
      toast.success('Temporary password generated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to reset password');
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (user) => {
    setBusy(true);
    try {
      await axios.put(`/api/users/${user.id}`, { status: user.status === 'active' ? 'inactive' : 'active' });
      toast.success('Account status updated');
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update account');
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async (user) => {
    setBusy(true);
    try {
      await axios.delete(`/api/users/${user.id}`);
      toast.success('Account deactivated');
      await fetchAll();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to deactivate account');
    } finally {
      setBusy(false);
    }
  };

  const rows = [
    ...(data.primaryAdmin ? [{ ...data.primaryAdmin, isPrimaryAdmin: true }] : []),
    ...(data.users || []),
  ];

  return (
    <DashboardLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold text-[var(--text-primary)]">User Accounts</h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Create logins for students, teachers, employees and parents.</p>
        </div>
        <button onClick={() => setFormOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2.5 text-[12px] font-semibold text-white shadow-lg transition hover:opacity-90">
          <Plus size={15} /> Add Account
        </button>
      </div>

      <div className="overflow-x-auto rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]">
        <table className="w-full min-w-[900px] text-[12px]">
          <thead>
            <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-input)]/60 text-[var(--text-secondary)]">
              {['Account', 'Role', 'User ID', 'Email', 'Status', 'Actions'].map((heading) => (
                <th key={heading} className="whitespace-nowrap px-4 py-3 text-left font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="py-12 text-center text-[var(--text-secondary)]">Loading accounts...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan="6" className="py-12 text-center text-[var(--text-secondary)]">No accounts found</td></tr>
            ) : rows.map((user) => (
              <tr key={user.id} className="border-b border-[var(--border-primary)]/60 transition hover:bg-[var(--bg-hover)]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-light)] text-[var(--accent)]"><UserCog size={16} /></span>
                    <div><p className="font-semibold text-[var(--text-primary)]">{user.name}</p><p className="text-[10px] text-[var(--text-secondary)]">{user.username}</p></div>
                  </div>
                </td>
                <td className="px-4 py-3 capitalize text-[var(--text-primary)]">{user.role.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-[var(--text-primary)]">{user.userId || user.username || '—'}</td>
                <td className="px-4 py-3 text-[var(--text-primary)]">{user.email || '—'}</td>
                <td className="px-4 py-3"><Pill tone={user.status === 'active' ? 'success' : 'neutral'}>{user.status}</Pill></td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    {!user.isPrimaryAdmin && (
                      <>
                        <button onClick={() => resetPassword(user)} disabled={busy} title="Reset password" className="rounded-lg bg-[var(--accent-light)] p-2 text-[var(--accent)] transition hover:opacity-75"><KeyRound size={14} /></button>
                        <button onClick={() => toggleStatus(user)} disabled={busy} title="Toggle status" className="rounded-lg bg-[var(--bg-input)] p-2 text-[var(--text-secondary)] transition hover:text-[var(--accent)]"><RefreshCw size={14} /></button>
                        <button onClick={() => deactivate(user)} disabled={busy} title="Deactivate account" className="rounded-lg bg-[var(--danger-bg)] p-2 text-[var(--danger-text)] transition hover:opacity-75"><Trash2 size={14} /></button>
                      </>
                    )}
                    {user.isPrimaryAdmin && <span className="text-[11px] text-[var(--text-muted)]">Primary</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Create User Account" subtitle="Temporary password is shown only once" icon={UserCog} width="max-w-2xl">
        <form onSubmit={createAccount} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Account Holder Name *"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} /></Field>
            <Field label="Role *">
              <select required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, linkedModel: '', linkedId: '' })} className={inputClass}>
                {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label="Username" hint="Leave blank to use linked Student ID or name"><input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className={inputClass} /></Field>
            <Field label="Email" hint="Required for OTP password recovery"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} /></Field>
            <Field label="Phone"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} /></Field>
            <Field label="Temporary Password" hint="Leave blank to generate a strong password"><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputClass} /></Field>
            <Field label="Link To Record">
              <select value={form.linkedModel} onChange={(e) => setForm({ ...form, linkedModel: e.target.value, linkedId: '' })} className={inputClass}>
                <option value="">No linked record</option>
                <option value="Student">Student</option>
                <option value="Employee">Employee</option>
              </select>
            </Field>
            {form.linkedModel && (
              <Field label="Linked Record *">
                <select required value={form.linkedId} onChange={(e) => setForm({ ...form, linkedId: e.target.value })} className={inputClass}>
                  <option value="">Select {form.linkedModel}</option>
                  {linkedOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </Field>
            )}
          </div>
          <div className="flex justify-end gap-3 border-t border-[var(--border-primary)] pt-4">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-[var(--border-primary)] px-4 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)]">Cancel</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60">{busy ? 'Saving...' : 'Create Account'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(credentials)} onClose={() => setCredentials(null)} title="Save These Credentials" subtitle="Shown once only" icon={KeyRound} width="max-w-md">
        <div className="space-y-3 text-[13px]">
          <p className="text-[var(--text-secondary)]">Share these details securely. The password is hashed and cannot be recovered later.</p>
          {[
            ['Username', credentials?.username],
            ['User ID', credentials?.userId],
            ['Temporary Password', credentials?.temporaryPassword],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-4 py-3">
              <p className="text-[11px] text-[var(--text-secondary)]">{label}</p>
              <p className="mt-1 break-all font-semibold text-[var(--text-primary)]">{value || '—'}</p>
            </div>
          ))}
          <button onClick={() => setCredentials(null)} className="w-full rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-2.5 text-[13px] font-semibold text-white">Done</button>
        </div>
      </Modal>
    </DashboardLayout>
  );
};

export default UserManagement;
