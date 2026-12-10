import { useNavigate } from 'react-router-dom';
import {
  Users, BookUser, BriefcaseBusiness, Wallet, Clock, ArrowUpRight, ArrowDownRight,
  TrendingUp, ReceiptText, BellRing, ClipboardList,
  CheckCircle2, AlertTriangle, CalendarDays, UserPlus, PhoneCall, Cake,
} from 'lucide-react';
import { Pill } from '../students/ui';
import { MetricCard, Panel, BarChart, RingChart, ProgressRow, ActivityList } from './UI';

const num = (value) => Number(value) || 0;
export const money = (value) => `PKR ${num(value).toLocaleString()}`;
const count = (value) => num(value).toLocaleString();
const date = (value) => (value ? new Date(value).toLocaleDateString() : '—');

const LinkButton = ({ label, onClick }) => (
  <button onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent-border)]">
    {label} <ArrowUpRight size={12} />
  </button>
);

const monthLabel = (value) => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const index = Number.isInteger(value) ? value : (Number(value?.monthIndex) || 0);
  return months[index] || String(value || '');
};

export const AdminDashboard = ({ data }) => {
  const navigate = useNavigate();
  const overview = data?.overview || {};
  const feeSegments = [
    { label: 'Paid', value: overview.feeStatusCounts?.paid, color: '#10B981' },
    { label: 'Partial', value: overview.feeStatusCounts?.partial, color: '#F59E0B' },
    { label: 'Unpaid', value: overview.feeStatusCounts?.unpaid, color: '#EF4444' },
  ];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Students" value={count(overview.totalStudents)} icon={Users} tone="accent" caption={`${count(overview.activeStudents)} active`} onClick={() => navigate('/students')} />
        <MetricCard label="Total Teachers" value={count(overview.totalTeachers)} icon={BookUser} tone="success" onClick={() => navigate('/teachers')} />
        <MetricCard label="Total Employees" value={count(overview.totalEmployees)} icon={BriefcaseBusiness} tone="info" onClick={() => navigate('/appraisals')} />
        <MetricCard label="Monthly Fee Collection" value={money(overview.monthlyFeeCollection)} icon={Wallet} tone="success" onClick={() => navigate('/fee-management')} />
        <MetricCard label="Pending Fees" value={money(overview.pendingFees)} icon={Clock} tone="danger" caption={`${count(overview.pendingFeeCount)} records`} onClick={() => navigate('/fee-management')} />
        <MetricCard label="Monthly Income" value={money(overview.monthlyIncome)} icon={TrendingUp} tone="accent" onClick={() => navigate('/finance')} />
        <MetricCard label="Total Expenses" value={money(overview.totalExpenses)} icon={ArrowDownRight} tone="warning" onClick={() => navigate('/finance')} />
        <MetricCard label="Net Revenue" value={money(overview.netRevenue)} icon={ArrowUpRight} tone={num(overview.netRevenue) >= 0 ? 'success' : 'danger'} onClick={() => navigate('/reports')} />
        <MetricCard label="Birthday Notifications" value={count(data?.notificationCategories?.birthdays?.total)} icon={Cake} tone="warning" caption={`${count(data?.notificationCategories?.birthdays?.unread)} unread`} onClick={() => navigate('/notifications?tab=birthdays')} />
        <MetricCard label="Fee Reminders" value={count(data?.notificationCategories?.fees?.active)} icon={ReceiptText} tone="danger" caption={`${count(data?.notificationCategories?.fees?.unread)} unread`} onClick={() => navigate('/notifications?tab=fees')} />
        <MetricCard label="Salary Reminders" value={count(data?.notificationCategories?.salaries?.active)} icon={Wallet} tone="info" caption={`${count(data?.notificationCategories?.salaries?.unread)} unread`} onClick={() => navigate('/notifications?tab=salaries')} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr,1fr]">
        <Panel title="Income & Expenses Trend" subtitle={`${data?.monthName || ''} ${data?.selectedYear || ''} overview`} icon={TrendingUp} action={<LinkButton label="Full report" onClick={() => navigate('/reports')} />}>
          <BarChart data={data?.finance?.yearly || []} keys={[{ key: 'totalIncome', label: 'Income', color: '#7C3AED' }, { key: 'totalExpenses', label: 'Expenses', color: '#F59E0B' }, { key: 'netRevenue', label: 'Net', color: '#10B981' }]} />
        </Panel>
        <Panel title="Fee Status" subtitle="Current month collection mix" icon={ReceiptText}>
          <RingChart segments={feeSegments} centerLabel="Records" />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Recent Admissions" icon={UserPlus} action={<LinkButton label="View all" onClick={() => navigate('/students')} />}>
          <ActivityList items={data?.students?.recentAdmissions || []} emptyMessage="No recent admissions" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.name}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.class || '—'}/{item.section || '—'} · {date(item.admissionDate)}</p></div>
              <Pill tone="success">{money(item.monthlyFee)}</Pill>
            </>
          )} />
        </Panel>
        <Panel title="Recent Fee Payments" icon={ReceiptText} action={<LinkButton label="Fee history" onClick={() => navigate('/fee-management')} />}>
          <ActivityList items={data?.recentFeePayments || []} emptyMessage="No recent payments yet" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.student?.name || 'Student'}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.receiptNumber || item.voucherNumber || date(item.paymentDate)}</p></div>
              <Pill tone="success">{money(item.paidAmount)}</Pill>
            </>
          )} />
        </Panel>
        <Panel title="Recent Notices" icon={BellRing} action={<LinkButton label="Notices" onClick={() => navigate('/notifications')} />}>
          <ActivityList items={data?.notices?.recent || []} emptyMessage="No active notices" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.title}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.category} · {date(item.publishedAt)}</p></div>
              {item.pinned ? <Pill tone="warning">Pinned</Pill> : <Pill tone="brand">{item.audience}</Pill>}
            </>
          )} />
        </Panel>
      </div>

      <div className="grid grid-cols-1">
        <Panel title="Reminder Feed" subtitle="Latest birthdays and active reminders" icon={BellRing} action={<LinkButton label="All notifications" onClick={() => navigate('/notifications')} />}>
          <ActivityList items={data?.notificationFeed || []} emptyMessage="No reminders or birthdays" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.personName || item.name || item.title || 'Notification'}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.title || item.message || '—'}</p></div>
              <Pill tone={item._kind === 'birthday' ? 'warning' : item._kind === 'fee' ? 'danger' : 'brand'}>{item.category || (item._kind === 'birthday' ? 'Birthday' : 'Reminder')}</Pill>
            </>
          )} />
        </Panel>
      </div>

      {data?.history?.length ? (
        <Panel title="Saved Monthly History" subtitle="Snapshots saved from finance reports" icon={CalendarDays}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[11px]">
              <thead className="text-[var(--text-secondary)]"><tr><th className="py-2">Month</th><th className="py-2">Students</th><th className="py-2">Collected</th><th className="py-2">Expenses</th><th className="py-2">Net</th></tr></thead>
              <tbody className="divide-y divide-[var(--border-primary)]">
                {data.history.map((item) => (
                  <tr key={`${item.year}-${item.month}`} className="text-[var(--text-primary)]">
                    <td className="py-2.5">{monthLabel(item.month - 1)} {item.year}</td>
                    <td className="py-2.5">{count(item.totalStudents)}</td>
                    <td className="py-2.5 text-[var(--success-text)]">{money(item.collectedFees)}</td>
                    <td className="py-2.5 text-[var(--warning-text)]">{money(item.totalExpenses)}</td>
                    <td className="py-2.5">{money(item.netRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </div>
  );
};

export const PrincipalDashboard = ({ data }) => {
  const navigate = useNavigate();
  const overview = data?.overview || {};
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Student Overview" value={count(overview.totalStudents)} icon={Users} tone="accent" caption={`${count(overview.newAdmissions)} new this month`} onClick={() => navigate('/students')} />
        <MetricCard label="Teacher Overview" value={count(overview.totalTeachers)} icon={BookUser} tone="success" onClick={() => navigate('/teachers')} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Student Gender Split" icon={Users}>
          <RingChart segments={[{ label: 'Boys', value: overview.boys, color: '#3B82F6' }, { label: 'Girls', value: overview.girls, color: '#EC4899' }]} centerLabel="Students" />
        </Panel>
        <Panel title="Pending Tasks" icon={CheckCircle2} action={<LinkButton label="Finance" onClick={() => navigate('/finance')} />}>
          <ActivityList items={data?.pendingTasks || []} emptyMessage="All caught up" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.title}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.detail}</p></div>
              <Pill tone={item.tone}>{count(item.count)}</Pill>
            </>
          )} />
        </Panel>
      </div>
    </div>
  );
};

export const AccountantDashboard = ({ data }) => {
  const navigate = useNavigate();
  const overview = data?.overview || {};
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Fee Collection" value={money(overview.monthlyFeeCollection)} icon={Wallet} tone="success" onClick={() => navigate('/fee-management')} />
        <MetricCard label="Pending Fees" value={money(overview.pendingFees)} icon={Clock} tone="danger" onClick={() => navigate('/fee-management')} />
        <MetricCard label="Salary Records" value={count(overview.salaryRecords)} icon={ReceiptText} tone="info" caption={`${money(overview.salaryPending)} pending`} onClick={() => navigate('/finance')} />
        <MetricCard label="Income" value={money(overview.monthlyIncome)} icon={TrendingUp} tone="accent" onClick={() => navigate('/finance')} />
        <MetricCard label="Expenses" value={money(overview.totalExpenses)} icon={ArrowDownRight} tone="warning" onClick={() => navigate('/finance')} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr,1fr]">
        <Panel title="Collection vs Expenses" subtitle="Yearly finance overview" icon={TrendingUp} action={<LinkButton label="Reports" onClick={() => navigate('/reports')} />}>
          <BarChart data={data?.finance?.yearly || []} keys={[{ key: 'feeIncome', label: 'Fees', color: '#7C3AED' }, { key: 'otherIncome', label: 'Other Income', color: '#3B82F6' }, { key: 'totalExpenses', label: 'Expenses', color: '#EF4444' }]} />
        </Panel>
        <Panel title="Reconciliation" icon={ClipboardList}>
          <div className="space-y-4">
            <ProgressRow label="Fees collected against expected" value={overview.monthlyFeeCollection} total={overview.expectedRevenue} color="#10B981" />
            <ProgressRow label="Salaries paid this month" value={overview.salaryPaid} total={num(overview.salaryPaid) + num(overview.salaryPending)} color="#7C3AED" />
            <ProgressRow label="Expense share of income" value={overview.totalExpenses} total={overview.monthlyIncome || overview.totalExpenses} color="#EF4444" />
            <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-3">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]"><span>Net Revenue</span><span className="text-[14px] font-bold text-[var(--text-primary)]">{money(overview.netRevenue)}</span></div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Expense Breakdown" icon={ArrowDownRight}>
          <RingChart segments={[{ label: 'Teacher Salaries', value: overview.teacherExpenses, color: '#7C3AED' }, { label: 'Employee Salaries', value: overview.employeeExpenses, color: '#3B82F6' }, { label: 'Other Expenses', value: overview.otherExpenses, color: '#F59E0B' }]} centerLabel="Expenses" />
        </Panel>
        <Panel title="Finance Follow-ups" icon={AlertTriangle}>
          <ActivityList items={data?.pendingTasks?.filter((item) => ['pending-fees', 'pending-salaries'].includes(item.id)) || []} emptyMessage="No finance follow-ups" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.title}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.detail}</p></div>
              <Pill tone={item.tone}>{count(item.count)}</Pill>
            </>
          )} />
        </Panel>
      </div>
    </div>
  );
};

export const ReceptionistDashboard = ({ data }) => {
  const navigate = useNavigate();
  const overview = data?.overview || {};
  const reception = data?.receptionist || {};
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="New Admissions" value={count(overview.newAdmissions)} icon={UserPlus} tone="success" caption="This month" onClick={() => navigate('/students')} />
        <MetricCard label="New Inquiries" value={count(reception.newInquiryCount)} icon={PhoneCall} tone="accent" onClick={() => navigate('/students')} />
        <MetricCard label="Total Students" value={count(overview.totalStudents)} icon={Users} tone="info" onClick={() => navigate('/students')} />
        <MetricCard label="Active Notices" value={count(overview.activeNotices)} icon={BellRing} tone="warning" onClick={() => navigate('/notifications')} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Recent Inquiries" subtitle="Latest admission leads" icon={PhoneCall} action={<LinkButton label="Registration desk" onClick={() => navigate('/students')} />}>
          <ActivityList items={reception.recentInquiries || []} emptyMessage="No inquiries recorded" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.studentName}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.phone} · {item.classInterested || 'Class not set'} · {date(item.createdAt)}</p></div>
              <Pill tone={item.status === 'New' ? 'warning' : item.status === 'Converted' ? 'success' : 'neutral'}>{item.status}</Pill>
            </>
          )} />
        </Panel>
        <Panel title="Recent Admissions" icon={UserPlus} action={<LinkButton label="Student list" onClick={() => navigate('/students')} />}>
          <ActivityList items={reception.recentAdmissions || []} emptyMessage="No recent admissions" renderItem={(item) => (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.name}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.class}/{item.section || '—'} · {date(item.admissionDate)}</p></div>
              <Pill tone="brand">{item.studentId || 'NEW'}</Pill>
            </>
          )} />
        </Panel>
      </div>
    </div>
  );
};
