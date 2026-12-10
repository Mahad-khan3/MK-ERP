import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { PhoneCall, Plus, UserCheck, Clock, Search } from 'lucide-react';
import { Pill } from './ui';

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const emptyForm = { studentName: '', parentName: '', phone: '', email: '', classInterested: '', source: 'Walk-in', notes: '', followUpDate: '' };
const date = (value) => (value ? new Date(value).toLocaleDateString() : '—');

const statusTone = (status) => {
  if (status === 'New') return 'warning';
  if (status === 'Contacted') return 'brand';
  if (status === 'Converted') return 'success';
  return 'neutral';
};

const RegistrationDesk = ({ classes = [], onAdmit }) => {
  const [inquiries, setInquiries] = useState([]);
  const [summary, setSummary] = useState({ New: 0, Contacted: 0, Converted: 0, Closed: 0, total: 0 });
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, summaryRes] = await Promise.all([
        axios.get('/api/inquiries', { params: { search, limit: 100 }, headers: authHeaders() }),
        axios.get('/api/inquiries/summary', { headers: authHeaders() }),
      ]);
      setInquiries(listRes.data || []);
      setSummary(summaryRes.data || { New: 0, Contacted: 0, Converted: 0, Closed: 0, total: 0 });
    } catch (error) {
      toast.error('Unable to load inquiries');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const save = async (event) => {
    event.preventDefault();
    if (!form.studentName.trim() || !form.phone.trim()) return toast.error('Student name and phone are required');
    setBusy(true);
    try {
      await axios.post('/api/inquiries', { ...form, followUpDate: form.followUpDate || undefined }, { headers: authHeaders() });
      setForm(emptyForm);
      toast.success('Inquiry saved');
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save inquiry');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (inquiry, status) => {
    try {
      await axios.patch(`/api/inquiries/${inquiry._id}`, { status }, { headers: authHeaders() });
      if (status === 'Converted' && onAdmit) onAdmit(inquiry);
      toast.success(`Inquiry marked ${status.toLowerCase()}`);
      await load();
    } catch (error) {
      toast.error('Unable to update inquiry');
    }
  };

  const field = (name, placeholder, type = 'text') => (
    <input value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} type={type} placeholder={placeholder} className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total Inquiries', value: summary.total, icon: PhoneCall, tone: 'text-[var(--accent)]' },
          { label: 'New', value: summary.New, icon: Clock, tone: 'text-[var(--warning-text)]' },
          { label: 'Contacted', value: summary.Contacted, icon: PhoneCall, tone: 'text-[#2563EB]' },
          { label: 'Converted', value: summary.Converted, icon: UserCheck, tone: 'text-[var(--success-text)]' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-3 rounded-[18px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-3.5">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-input)] ${item.tone}`}><Icon size={18} /></span>
              <div><p className="text-[10px] text-[var(--text-secondary)]">{item.label}</p><p className="text-[17px] font-bold text-[var(--text-primary)]">{item.value || 0}</p></div>
            </div>
          );
        })}
      </div>

      <form onSubmit={save} className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
        <div className="mb-4 flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-light)] text-[var(--accent)]"><Plus size={15} /></span><h3 className="text-[13px] font-semibold text-[var(--text-primary)]">New Inquiry</h3></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {field('studentName', 'Student name *')}
          {field('parentName', 'Parent / guardian')}
          {field('phone', 'Phone number *')}
          {field('email', 'Email')}
          <select value={form.classInterested} onChange={(event) => setForm({ ...form, classInterested: event.target.value })} className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"><option value="">Interested class</option>{classes.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          <select value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-2 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">{['Walk-in', 'Phone', 'Website', 'Referral', 'Social Media'].map((item) => <option key={item} value={item}>{item}</option>)}</select>
          {field('followUpDate', 'Follow-up date', 'date')}
          {field('notes', 'Notes')}
        </div>
        <div className="mt-4 flex justify-end"><button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"><Plus size={14} /> {busy ? 'Saving...' : 'Save Inquiry'}</button></div>
      </form>

      <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-primary)] px-4 py-3">
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">Inquiry List</h3>
          <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search inquiries" className="w-[200px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] py-2 pl-8 pr-3 text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" /></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[11px]">
            <thead className="bg-[var(--bg-input)]/60 text-[var(--text-secondary)]"><tr>{['Student', 'Contact', 'Interested Class', 'Source', 'Follow-up', 'Status', 'Actions'].map((heading) => <th key={heading} className="px-4 py-2.5 text-left font-semibold">{heading}</th>)}</tr></thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {loading ? <tr><td colSpan="7" className="py-10 text-center text-[var(--text-secondary)]">Loading inquiries...</td></tr> : inquiries.length ? inquiries.map((item) => (
                <tr key={item._id} className="hover:bg-[var(--bg-hover)]">
                  <td className="px-4 py-3"><p className="font-semibold text-[var(--text-primary)]">{item.studentName}</p><p className="text-[10px] text-[var(--text-secondary)]">{item.parentName || '—'}</p></td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">{item.phone}</td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">{item.classInterested || '—'}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{item.source}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{date(item.followUpDate)}</td>
                  <td className="px-4 py-3"><Pill tone={statusTone(item.status)}>{item.status}</Pill></td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-1.5"><button onClick={() => changeStatus(item, 'Contacted')} className="rounded-lg bg-[var(--bg-input)] px-2 py-1 text-[10px] font-semibold text-[var(--text-secondary)]">Contacted</button><button onClick={() => changeStatus(item, 'Converted')} className="rounded-lg bg-[var(--success-bg)] px-2 py-1 text-[10px] font-semibold text-[var(--success-text)]">Converted</button></div></td>
                </tr>
              )) : <tr><td colSpan="7" className="py-10 text-center text-[var(--text-secondary)]">No inquiries found</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default RegistrationDesk;
