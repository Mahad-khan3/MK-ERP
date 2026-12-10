import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../lib/apiClient';
import DashboardLayout from '../components/DashboardLayout';
import { StatCard, Pill, ConfirmDialog, EmptyState, Field, inputClass } from '../components/teachers/ui';
import { NoticeModal } from '../components/notifications/NoticeModal';
import {
  RefreshCw, Plus, Pencil, Trash2, BellRing, History, Cake, Search,
  Pin, CalendarDays, Check, CheckCheck, Clock, ReceiptText, Wallet,
  ChevronDown, ChevronUp, ArrowUpRight,
} from 'lucide-react';

const today = () => new Date().toISOString().slice(0, 10);
const newReference = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `NT-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
};
const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '—');
const formatDateTime = (value) => (value ? new Date(value).toLocaleString() : '—');
const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;

const TABS = [
  { id: 'notices', label: 'Internal Notices', icon: BellRing },
  { id: 'history', label: 'Notice History', icon: History },
  { id: 'birthdays', label: 'Birthday Notifications', icon: Cake },
  { id: 'fees', label: 'Student Fee Reminders', icon: ReceiptText },
  { id: 'salaries', label: 'Teacher Salary Reminders', icon: Wallet },
];
const TAB_IDS = TABS.map((item) => item.id);
const REMINDER_CATEGORY = { fees: 'fee', salaries: 'salary' };

const Notifications = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = TAB_IDS.includes(tabParam) ? tabParam : 'notices';
  const reminderCategory = REMINDER_CATEGORY[tab] || '';
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notices, setNotices] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [selectedNoticeId, setSelectedNoticeId] = useState('');
  const [history, setHistory] = useState({ noticeTitle: '', revisions: [] });
  const [birthdayDate, setBirthdayDate] = useState(today());
  const [birthdays, setBirthdays] = useState({ date: today(), notifications: [] });
  const [summary, setSummary] = useState({ activeNotices: 0, categories: {} });
  const [reminders, setReminders] = useState([]);
  const [reminderStatus, setReminderStatus] = useState('active');
  const [reminderDetails, setReminderDetails] = useState({});
  const [expandedReminder, setExpandedReminder] = useState('');
  const [noticeModal, setNoticeModal] = useState({ open: false, notice: null });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const noticeQuery = useMemo(() => ({
    archived: showArchived,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
  }), [showArchived, search, category]);

  const selectTab = (nextTab) => {
    const params = new URLSearchParams(searchParams);
    if (nextTab === 'notices') params.delete('tab');
    else params.set('tab', nextTab);
    setSearchParams(params, { replace: true });
  };

  const loadNotices = async () => {
    try {
      const res = await api.get('/api/notifications/notices', { params: noticeQuery });
      const rows = res.data || [];
      setNotices(rows);
      setSelectedNoticeId((current) => current && rows.some((item) => item._id === current) ? current : (rows[0]?._id || ''));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load notices');
    }
  };

  const loadBirthdays = async (date = birthdayDate) => {
    try {
      const res = await api.get('/api/notifications/birthdays', { params: { date } });
      setBirthdays(res.data || { date, notifications: [] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load birthdays');
    }
  };

  const loadSummary = async () => {
    try {
      const res = await api.get('/api/notifications/summary');
      setSummary(res.data || { activeNotices: 0, categories: {} });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load notification summary');
    }
  };

  const loadReminders = useCallback(async (nextTab, status) => {
    const apiCategory = REMINDER_CATEGORY[nextTab];
    if (!apiCategory) return;
    try {
      const res = await api.get('/api/notifications/reminders', {
        params: { category: apiCategory, status },
      });
      setReminders(res.data?.notifications || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load reminders');
    }
  }, []);

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      loadNotices(),
      loadBirthdays(),
      loadSummary(),
      ...(reminderCategory ? [loadReminders(tab, reminderStatus)] : []),
    ]);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [noticeQuery]);
  useEffect(() => { loadBirthdays(birthdayDate); }, [birthdayDate]);

  useEffect(() => {
    if (!reminderCategory) {
      setReminders([]);
      return;
    }
    loadReminders(tab, reminderStatus);
  }, [tab, reminderStatus, reminderCategory, loadReminders]);

  useEffect(() => {
    if (!selectedNoticeId) {
      setHistory({ noticeTitle: '', revisions: [] });
      return;
    }
    api.get(`/api/notifications/notices/${selectedNoticeId}/history`)
      .then((res) => setHistory(res.data || { noticeTitle: '', revisions: [] }))
      .catch((error) => toast.error(error.response?.data?.message || 'Failed to load notice history'));
  }, [selectedNoticeId, notices]);

  const saveNotice = async (payload) => {
    setBusy(true);
    try {
      const editing = Boolean(noticeModal.notice?._id);
      const body = { ...payload, idempotencyKey: noticeModal.notice?.idempotencyKey || newReference() };
      if (editing) await api.put(`/api/notifications/notices/${noticeModal.notice._id}`, body);
      else await api.post('/api/notifications/notices', body);
      toast.success(editing ? 'Notice updated' : 'Notice added');
      setNoticeModal({ open: false, notice: null });
      await Promise.all([loadNotices(), loadSummary()]);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save notice');
    } finally {
      setBusy(false);
    }
  };

  const archiveNotice = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.delete(`/api/notifications/notices/${deleteTarget._id}`);
      toast.success('Notice archived');
      setDeleteTarget(null);
      await Promise.all([loadNotices(), loadSummary()]);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to archive notice');
    } finally {
      setBusy(false);
    }
  };

  const toggleBirthdayRead = async (notification, isRead) => {
    try {
      const res = await api.patch(`/api/notifications/birthdays/${notification._id}/read`, { isRead });
      setBirthdays((current) => ({
        ...current,
        notifications: current.notifications.map((item) => item._id === res.data._id ? res.data : item),
      }));
      await loadSummary();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update notification');
    }
  };

  const toggleReminderRead = async (reminder, isRead) => {
    try {
      const res = await api.patch(`/api/notifications/reminders/${reminder._id}/read`, { isRead });
      setReminders((current) => current.map((item) => item._id === res.data._id ? res.data : item));
      setReminderDetails((current) => ({ ...current, [res.data._id]: res.data }));
      await Promise.all([loadSummary(), loadReminders(tab, reminderStatus)]);
      toast.success(isRead ? 'Reminder marked as read' : 'Reminder marked as unread');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update reminder');
    }
  };

  const toggleReminderDetails = async (id) => {
    if (expandedReminder === id) {
      setExpandedReminder('');
      return;
    }
    setExpandedReminder(id);
    if (reminderDetails[id]) return;
    try {
      const res = await api.get(`/api/notifications/reminders/${id}`);
      setReminderDetails((current) => ({ ...current, [id]: res.data }));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load reminder details');
    }
  };

  const renderReminder = (reminder) => {
    const detail = reminderDetails[reminder._id] || reminder;
    const isFee = tab === 'fees';
    const recordLink = isFee
      ? `/students?search=${encodeURIComponent(reminder.personName || '')}`
      : `/teacher-profiles?search=${encodeURIComponent(reminder.personName || '')}`;
    const expanded = expandedReminder === reminder._id;
    return (
      <div key={reminder._id} className={`rounded-[20px] border bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)] ${reminder.isRead ? 'border-[var(--border-primary)]' : 'border-[var(--accent-border)]'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Pill tone="brand">{reminder.title || reminder.category}</Pill>
              <Pill tone={reminder.status === 'Resolved' ? 'success' : 'warning'}>{reminder.status || 'Active'}</Pill>
              {!reminder.isRead && <Pill tone="danger">Unread</Pill>}
            </div>
            <h3 className="truncate text-[15px] font-bold text-[var(--text-primary)]">{reminder.personName || '—'}</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">{reminder.category}</p>
          </div>
          <button onClick={() => toggleReminderRead(reminder, !reminder.isRead)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold ${reminder.isRead ? 'border border-[var(--border-primary)] text-[var(--text-secondary)]' : 'bg-[var(--accent-light)] text-[var(--accent)]'}`}>
            {reminder.isRead ? <Check size={12} /> : <CheckCheck size={12} />}
            {reminder.isRead ? 'Mark unread' : 'Mark read'}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-3 text-[11px] text-[var(--text-secondary)] sm:grid-cols-2">
          <span>Month: <strong className="text-[var(--text-primary)]">{reminder.monthLabel || '—'}</strong></span>
          <span className="inline-flex items-center gap-1"><CalendarDays size={12} /> Due {formatDate(reminder.dueDate || reminder.dueDateKey)}</span>
          <span>Remaining amount: <strong className="text-[var(--danger-text)]">{money(reminder.amount)}</strong></span>
          <span>Reminder date: {formatDate(reminder.reminderDate)}</span>
        </div>
        <p className="mt-3 whitespace-pre-wrap text-[12px] leading-6 text-[var(--text-secondary)]">{reminder.message}</p>
        <button onClick={() => toggleReminderDetails(reminder._id)} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
          {expanded ? 'Hide details' : 'View details'}
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
        {expanded && (
          <div className="mt-3 space-y-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-3 text-[11px] text-[var(--text-secondary)]">
            <p><strong className="text-[var(--text-primary)]">Reference:</strong> {detail.referenceType || '—'} · {detail.referenceId || '—'}</p>
            <p><strong className="text-[var(--text-primary)]">Person:</strong> {detail.personType || '—'} · {detail.personId || '—'}</p>
            <p><strong className="text-[var(--text-primary)]">Cycle:</strong> {detail.cycle ?? '—'}</p>
            <p><strong className="text-[var(--text-primary)]">Metadata:</strong> {JSON.stringify(detail.metadata || {})}</p>
            <Link to={recordLink} className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
              {isFee ? 'Open student fee record' : 'Open teacher salary record'} <ArrowUpRight size={12} />
            </Link>
          </div>
        )}
      </div>
    );
  };

  const categories = summary.categories || {};

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold text-[var(--text-primary)]">Alerts &amp; Notifications</h1>
            <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Internal notices, notice history, birthdays and fee/salary reminders.</p>
          </div>
          <button onClick={() => { loadData(); }} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--text-primary)]"><RefreshCw size={14} /> Refresh</button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Active Notices" value={summary.activeNotices} icon={BellRing} />
          <StatCard label="Birthday Notifications" value={categories.birthdays?.total || 0} caption={`${categories.birthdays?.unread || 0} unread`} icon={Cake} tone="text-[#10B981]" />
          <StatCard label="Fee Reminders" value={categories.fees?.active || 0} caption={`${categories.fees?.unread || 0} unread`} icon={ReceiptText} tone="text-[#F59E0B]" />
          <StatCard label="Salary Reminders" value={categories.salaries?.active || 0} caption={`${categories.salaries?.unread || 0} unread`} icon={Wallet} tone="text-[#3B82F6]" />
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => selectTab(id)} className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition ${tab === id ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {tab === 'notices' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <Field label="Search" className="min-w-[220px] flex-1"><div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} className={`${inputClass} pl-9`} placeholder="Search notices" /></div></Field>
              <Field label="Category"><input value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass} placeholder="All categories" /></Field>
              <div className="flex items-center gap-2 pb-1">
                <button onClick={() => setShowArchived(false)} className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${!showArchived ? 'bg-[var(--accent-light)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>Active</button>
                <button onClick={() => setShowArchived(true)} className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${showArchived ? 'bg-[var(--accent-light)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>Archived</button>
              </div>
              <button onClick={() => setNoticeModal({ open: true, notice: { _id: '' } })} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2 text-[12px] font-semibold text-white"><Plus size={14} /> Add Notice</button>
            </div>
            {notices.length ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {notices.map((notice) => (
                  <div key={notice._id} className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          {notice.pinned && <Pill tone="warning"><Pin size={11} /> Pinned</Pill>}
                          <Pill tone="brand">{notice.category}</Pill>
                          <Pill tone="neutral">{notice.audience}</Pill>
                        </div>
                        <h3 className="text-[15px] font-bold text-[var(--text-primary)]">{notice.title}</h3>
                      </div>
                      {!showArchived && (
                        <div className="flex items-center gap-2">
                          <button onClick={() => setNoticeModal({ open: true, notice })} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--text-secondary)]"><Pencil size={13} /></button>
                          <button onClick={() => setDeleteTarget(notice)} className="rounded-lg border border-[var(--border-primary)] p-1.5 text-[var(--danger-text)]"><Trash2 size={13} /></button>
                        </div>
                      )}
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-[12px] leading-6 text-[var(--text-secondary)]">{notice.description}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--border-primary)] pt-3 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1"><CalendarDays size={12} /> Published {formatDate(notice.publishedAt)}</span>
                      {notice.expiryDate && <span className="inline-flex items-center gap-1"><Clock size={12} /> Expires {formatDate(notice.expiryDate)}</span>}
                      <button onClick={() => { setSelectedNoticeId(notice._id); selectTab('history'); }} className="ml-auto inline-flex items-center gap-1 font-semibold text-[var(--accent)]"><History size={12} /> History</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={BellRing} title={showArchived ? 'No archived notices' : 'No notices yet'} message={showArchived ? 'Archived notices will appear here.' : 'Create a notice to share an announcement.'} />}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-4">
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <Field label="Select Notice"><select value={selectedNoticeId} onChange={(event) => setSelectedNoticeId(event.target.value)} className={inputClass}><option value="">Select a notice</option>{notices.map((notice) => <option key={notice._id} value={notice._id}>{notice.title}</option>)}</select></Field>
            </div>
            <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border-primary)] pb-3"><h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{history.noticeTitle || 'Notice History'}</h3><Pill tone="neutral">{history.revisions.length} versions</Pill></div>
              {history.revisions.length ? (
                <div className="space-y-3">
                  {history.revisions.map((revision) => (
                    <div key={revision.entryId} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Pill tone={revision.action === 'Deleted' ? 'danger' : revision.action === 'Created' ? 'success' : 'brand'}>{revision.action}</Pill><span className="text-[11px] text-[var(--text-secondary)]">{formatDateTime(revision.date)}</span></div><span className="text-[11px] text-[var(--text-muted)]">{revision.note}</span></div>
                      <p className="mt-3 text-[13px] font-semibold text-[var(--text-primary)]">{revision.title || '—'}</p>
                      <p className="mt-1 line-clamp-2 text-[12px] text-[var(--text-secondary)]">{revision.description || '—'}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[var(--text-muted)]"><span>Category: {revision.category}</span><span>Audience: {revision.audience}</span>{revision.pinned && <span>Pinned</span>}</div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={History} title="No history available" message="Select a notice to view its change history." />}
            </div>
          </div>
        )}

        {tab === 'birthdays' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <Field label="Date"><input type="date" value={birthdayDate} onChange={(event) => setBirthdayDate(event.target.value)} className={inputClass} /></Field>
              <Pill tone="neutral">{birthdays.notifications.length} birthday notification{birthdays.notifications.length === 1 ? '' : 's'}</Pill>
            </div>
            {birthdays.notifications.length ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {birthdays.notifications.map((notification) => (
                  <div key={notification._id} className={`rounded-[20px] border bg-[var(--bg-card)] p-5 shadow-[var(--glass-shadow)] ${notification.isRead ? 'border-[var(--border-primary)]' : 'border-[var(--accent-border)]'}`}>
                    <div className="flex items-start gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)] text-[17px] font-bold text-white">{notification.name?.slice(0, 1) || '?'}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><Pill tone="brand">{notification.personType}</Pill>{!notification.isRead && <Pill tone="warning">New</Pill>}</div>
                        <h3 className="mt-2 truncate text-[15px] font-bold text-[var(--text-primary)]">{notification.name}</h3>
                        <p className="text-[11px] text-[var(--text-secondary)]">{notification.code || '—'} {notification.designation ? `· ${notification.designation}` : ''}</p>
                      </div>
                    </div>
                    <p className="mt-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-3 text-[12px] text-[var(--text-secondary)]">{notification.message}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span>Birthday: {formatDate(notification.birthDate || notification.notificationDate || birthdays.date)}</span>
                      <button onClick={() => toggleBirthdayRead(notification, !notification.isRead)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${notification.isRead ? 'border border-[var(--border-primary)] text-[var(--text-secondary)]' : 'bg-[var(--accent-light)] text-[var(--accent)]'}`}>
                        {notification.isRead ? <Check size={12} /> : <CheckCheck size={12} />}
                        {notification.isRead ? 'Mark unread' : 'Mark read'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={Cake} title="No birthdays on this date" message="Add date of birth to student or employee records to see in-app birthday reminders." />}
          </div>
        )}

        {(tab === 'fees' || tab === 'salaries') && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4">
              <div className="flex items-center gap-2">
                <button onClick={() => setReminderStatus('active')} className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${reminderStatus === 'active' ? 'bg-[var(--accent-light)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>Active</button>
                <button onClick={() => setReminderStatus('all')} className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${reminderStatus === 'all' ? 'bg-[var(--accent-light)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>All</button>
              </div>
              <Pill tone="neutral">{reminders.length} reminder{reminders.length === 1 ? '' : 's'}</Pill>
            </div>
            {reminders.length ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{reminders.map(renderReminder)}</div>
            ) : (
              <EmptyState
                icon={tab === 'fees' ? ReceiptText : Wallet}
                title={tab === 'fees' ? 'No fee reminders' : 'No salary reminders'}
                message="Reminders appear here when a fee or salary payment is pending past its due date."
              />
            )}
          </div>
        )}
      </div>

      <NoticeModal open={noticeModal.open} notice={noticeModal.notice} onClose={() => setNoticeModal({ open: false, notice: null })} onSubmit={saveNotice} busy={busy} />
      <ConfirmDialog open={Boolean(deleteTarget)} title="Archive notice" message={`Archive "${deleteTarget?.title || ''}"? The notice and its history will be preserved.`} confirmLabel="Archive" busy={busy} onConfirm={archiveNotice} onCancel={() => setDeleteTarget(null)} />
    </DashboardLayout>
  );
};

export default Notifications;
