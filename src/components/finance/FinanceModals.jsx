import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Wallet, Receipt } from 'lucide-react';
import { Modal, Field, inputClass } from '../teachers/ui';

const newReference = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `TX-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
};

const money = (value) => `PKR ${(Number(value) || 0).toLocaleString()}`;

export const FeeCollectionModal = ({ open, fee, onClose, onSubmit, busy }) => {
  const [form, setForm] = useState({ amount: '', discountAmount: 0, discountPercent: 0, paymentMethod: 'Cash', transactionId: '' });

  useEffect(() => {
    if (!open || !fee) return;
    const base = Number(fee.student?.monthlyFee ?? fee.monthlyFee ?? 0);
    const discount = Number(fee.discountAmount ?? fee.student?.feeConcession ?? 0);
    setForm({
      amount: String(fee.remainingAmount ?? Math.max(base - discount, 0)),
      discountAmount: String(discount),
      discountPercent: '0',
      paymentMethod: 'Cash',
      transactionId: newReference(),
    });
  }, [open, fee]);

  if (!fee) return null;
  const base = Number(fee.student?.monthlyFee ?? fee.monthlyFee ?? 0);
  const discountAmount = Math.max(Number(form.discountAmount) || 0, 0);
  const discountPercent = Math.max(Number(form.discountPercent) || 0, 0);
  const payable = Math.max(base - discountAmount - Math.round(base * discountPercent / 100), 0);
  const due = Number(fee.remainingAmount ?? payable);
  const amount = Number(form.amount) || 0;

  const submit = () => {
    if (!amount || amount <= 0) return toast.error('Enter a valid payment amount');
    if (amount > due) return toast.error(`Amount cannot exceed pending dues of ${money(due)}`);
    onSubmit({
      student: fee.student?._id || fee.student,
      month: fee.month,
      year: fee.year,
      monthlyFee: base,
      paidAmount: amount,
      discountAmount,
      discountPercent,
      paymentMethod: form.paymentMethod,
      transactionId: form.transactionId,
      idempotencyKey: form.transactionId,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Collect Student Fee"
      subtitle={`${fee.student?.name || 'Student'} · ${fee.month} ${fee.year}`}
      icon={Wallet}
      width="max-w-lg"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-4 text-[12px]">
          <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Monthly fee</span><span className="font-semibold text-[var(--text-primary)]">{money(base)}</span></div>
          <div className="mt-1 flex justify-between"><span className="text-[var(--text-secondary)]">Concession / discount</span><span className="font-semibold text-[var(--warning-text)]">{money(discountAmount + Math.round(base * discountPercent / 100))}</span></div>
          <div className="mt-1 flex justify-between"><span className="text-[var(--text-secondary)]">Payable after discount</span><span className="font-semibold text-[var(--text-primary)]">{money(payable)}</span></div>
          <div className="mt-1 flex justify-between"><span className="text-[var(--text-secondary)]">Pending dues</span><span className="font-semibold text-[var(--danger-text)]">{money(due)}</span></div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={`Payment Amount (PKR) · Max ${money(due)}`}>
            <input type="number" min="1" max={due} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Payment Method">
            <select value={form.paymentMethod} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value })} className={inputClass}>
              {['Cash', 'Bank Transfer', 'Online', 'Cheque', 'Other'].map((method) => <option key={method}>{method}</option>)}
            </select>
          </Field>
          <Field label="Discount Amount (PKR)">
            <input type="number" min="0" value={form.discountAmount} onChange={(event) => setForm({ ...form, discountAmount: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Discount Percent (%)">
            <input type="number" min="0" max="100" value={form.discountPercent} onChange={(event) => setForm({ ...form, discountPercent: event.target.value })} className={inputClass} />
          </Field>
        </div>
        <Field label="Transaction Reference" hint="Used to prevent duplicate submissions">
          <input value={form.transactionId} onChange={(event) => setForm({ ...form, transactionId: event.target.value })} className={`${inputClass} font-mono text-[11px]`} />
        </Field>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={submit} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"><Receipt size={14} /> {busy ? 'Saving...' : 'Collect Fee'}</button>
        </div>
      </div>
    </Modal>
  );
};

export const TransactionModal = ({ open, transaction, initialType = 'income', onClose, onSubmit, busy }) => {
  const buildForm = (row) => {
    const type = row?.type || initialType;
    const source = row || {};
    return {
      type,
      category: source.category || (type === 'income' ? 'Other Income' : 'Employee Salary'),
      title: source.title || '',
      amount: String(source.amount ?? ''),
      transactionDate: source.transactionDate ? String(source.transactionDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      paymentMethod: source.paymentMethod || 'Cash',
      referenceNumber: source.referenceNumber || newReference(),
      notes: source.notes || '',
    };
  };
  const [form, setForm] = useState(() => buildForm(transaction));

  useEffect(() => {
    if (open) setForm(buildForm(transaction));
  }, [open, transaction, initialType]);

  if (!transaction) return null;

  const categories = form.type === 'income' ? ['Other Income'] : ['Employee Salary', 'Other Expense'];

  const submit = () => {
    if (!form.title.trim()) return toast.error('Title is required');
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return toast.error('Enter a valid amount');
    onSubmit({
      ...form,
      amount,
      idempotencyKey: form.referenceNumber,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction._id ? 'Edit Transaction' : form.type === 'income' ? 'Add Other Income' : 'Add Expense'}
      subtitle={transaction._id ? `Voucher ${transaction.voucherNumber || '—'}` : 'Duplicate references are automatically blocked'}
      icon={Wallet}
      width="max-w-lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value, category: event.target.value === 'income' ? 'Other Income' : 'Employee Salary' })} className={inputClass} disabled={Boolean(transaction._id)}>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </Field>
          <Field label="Category">
            <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className={inputClass}>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Title">
          <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="e.g. Donation, Bus salary, Utilities" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Amount (PKR)">
            <input type="number" min="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Date">
            <input type="date" value={form.transactionDate} onChange={(event) => setForm({ ...form, transactionDate: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Payment Method">
            <select value={form.paymentMethod} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value })} className={inputClass}>
              {['Cash', 'Bank Transfer', 'Online', 'Cheque', 'Other'].map((method) => <option key={method}>{method}</option>)}
            </select>
          </Field>
          <Field label="Reference Number" hint="Must be unique per school">
            <input value={form.referenceNumber} onChange={(event) => setForm({ ...form, referenceNumber: event.target.value })} className={`${inputClass} font-mono text-[11px]`} />
          </Field>
        </div>
        <Field label="Notes">
          <textarea rows="2" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className={`${inputClass} resize-none`} />
        </Field>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={submit} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50">{busy ? 'Saving...' : transaction._id ? 'Save Changes' : 'Record Transaction'}</button>
        </div>
      </div>
    </Modal>
  );
};
