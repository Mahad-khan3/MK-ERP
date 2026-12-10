import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Pill } from '../students/ui';

const num = (value) => Number(value) || 0;
const short = (value) => {
  const amount = num(value);
  if (Math.abs(amount) >= 1000000) return `${(amount / 1000000).toFixed(1)}M`;
  if (Math.abs(amount) >= 1000) return `${(amount / 1000).toFixed(1)}K`;
  return String(Math.round(amount));
};

const tones = {
  accent: { icon: 'text-[var(--accent)]', bg: 'bg-[var(--accent-light)]', bar: '#7C3AED' },
  success: { icon: 'text-[var(--success-text)]', bg: 'bg-[var(--success-bg)]', bar: '#10B981' },
  danger: { icon: 'text-[var(--danger-text)]', bg: 'bg-[var(--danger-bg)]', bar: '#EF4444' },
  warning: { icon: 'text-[var(--warning-text)]', bg: 'bg-[var(--warning-bg)]', bar: '#F59E0B' },
  info: { icon: 'text-[#2563EB]', bg: 'bg-blue-500/10', bar: '#3B82F6' },
};

export const MetricCard = ({ label, value, icon: Icon, tone = 'accent', caption, onClick }) => {
  const style = tones[tone] || tones.accent;
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper onClick={onClick} className={`glass-card lift relative overflow-hidden rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 text-left shadow-[var(--glass-shadow)] ${onClick ? 'transition hover:-translate-y-0.5' : ''}`}>
      <span className="pointer-events-none absolute inset-x-5 top-0 h-[3px] rounded-full" style={{ background: style.bar }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-[var(--text-secondary)]">{label}</p>
          <p className="mt-2 truncate text-[22px] font-bold leading-none text-[var(--text-primary)]">{value}</p>
          {caption ? <p className="mt-2 truncate text-[10px] text-[var(--text-muted)]">{caption}</p> : null}
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.bg} ${style.icon}`}><Icon size={18} /></span>
      </div>
      {onClick ? <ArrowRight size={13} className="absolute bottom-3 right-3 text-[var(--text-muted)]" /> : null}
    </Wrapper>
  );
};

export const Panel = ({ title, subtitle, icon: Icon, action, children, className = '' }) => (
  <section className={`glass-card overflow-hidden rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--glass-shadow)] ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-primary)] px-5 py-4">
      <div className="flex items-center gap-3">
        {Icon ? <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-light)] text-[var(--accent)]"><Icon size={17} /></span> : null}
        <div>
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
    <div className="p-5">{children}</div>
  </section>
);

export const BarChart = ({ data = [], keys = [], height = 190 }) => {
  const values = data.flatMap((row) => keys.map((key) => num(row[key.key])));
  const max = Math.max(...values, 1);
  const legend = keys.map((key) => ({ label: key.label, color: key.color }));
  return (
    <div>
      <div className="flex h-[190px] items-end gap-2" style={{ height }}>
        {data.length ? data.map((row) => (
          <div key={row.label || row.monthIndex} className="flex h-full flex-1 flex-col justify-end gap-1.5">
            <div className="flex h-full items-end justify-center gap-1" title={keys.map((key) => `${key.label}: ${num(row[key.key]).toLocaleString()}`).join(' | ')}>
              {keys.map((key) => (
                <div key={key.key} className="w-full max-w-[18px] rounded-t-md transition-all duration-500" style={{ height: `${Math.max(3, (num(row[key.key]) / max) * 100)}%`, background: key.color, opacity: 0.9 }} />
              ))}
            </div>
            <p className="truncate text-center text-[10px] text-[var(--text-secondary)]">{row.label}</p>
          </div>
        )) : <p className="m-auto text-[12px] text-[var(--text-secondary)]">No chart data available</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {legend.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)]">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} /> {item.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export const RingChart = ({ segments = [], centerLabel = 'Total', centerValue }) => {
  const total = segments.reduce((sum, item) => sum + num(item.value), 0);
  let cursor = 0;
  const pieces = segments.map((item) => {
    const start = cursor;
    const percentage = total ? (num(item.value) / total) * 100 : 0;
    cursor += percentage;
    return `${item.color} ${start}% ${cursor}%`;
  }).join(', ');
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div className="relative flex h-[140px] w-[140px] items-center justify-center rounded-full" style={{ background: pieces ? `conic-gradient(${pieces})` : 'conic-gradient(var(--border-primary) 0% 100%)' }}>
        <div className="flex h-[104px] w-[104px] flex-col items-center justify-center rounded-full bg-[var(--bg-card)] text-center shadow-inner">
          <p className="text-[10px] text-[var(--text-secondary)]">{centerLabel}</p>
          <p className="text-[18px] font-bold text-[var(--text-primary)]">{centerValue ?? short(total)}</p>
        </div>
      </div>
      <div className="space-y-2">
        {segments.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-6 text-[11px]">
            <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} /> {item.label}</span>
            <span className="font-semibold text-[var(--text-primary)]">{num(item.value).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProgressRow = ({ label, value, total, color = '#7C3AED', suffix = '' }) => {
  const percentage = total ? Math.min(100, Math.round((num(value) / num(total)) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="font-semibold text-[var(--text-primary)]">{percentage}%{suffix}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-hover)]">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percentage}%`, background: color }} />
      </div>
    </div>
  );
};

export const ActivityList = ({ items = [], emptyMessage = 'Nothing to show yet', renderItem }) => {
  if (!items.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <AlertTriangle size={18} className="text-[var(--text-muted)]" />
        <p className="text-[12px] text-[var(--text-secondary)]">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <div className="divide-y divide-[var(--border-primary)]">
      {items.map((item, index) => (
        <div key={item._id || item.id || index} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          {renderItem ? renderItem(item) : (
            <>
              <div className="min-w-0"><p className="truncate text-[12px] font-medium text-[var(--text-primary)]">{item.title}</p><p className="truncate text-[10px] text-[var(--text-secondary)]">{item.subtitle}</p></div>
              {item.badge ? <Pill tone={item.tone || 'neutral'}>{item.badge}</Pill> : null}
            </>
          )}
        </div>
      ))}
    </div>
  );
};
