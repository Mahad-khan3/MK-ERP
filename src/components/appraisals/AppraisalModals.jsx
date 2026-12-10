import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { UserRoundCog, ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import { Modal, Field, inputClass } from '../teachers/ui';

const today = () => new Date().toISOString().slice(0, 10);
const round = (value) => Math.round((Number(value) || 0) * 100) / 100;
const gradeFor = (percentage, rules = []) => {
  const sorted = [...rules].sort((a, b) => Number(b.minPercentage) - Number(a.minPercentage));
  if (!sorted.length) return 'A';
  return (sorted.find((rule) => percentage >= Number(rule.minPercentage)) || sorted[sorted.length - 1]).grade;
};

export const EmployeeModal = ({ open, employee, onClose, onSubmit, busy }) => {
  const [form, setForm] = useState({
    name: '', designation: '', department: '', phone: '', email: '', dateOfBirth: '',
    joiningDate: today(), salary: '0', address: '', emergencyContact: '', notes: '',
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      name: employee?.name || '',
      designation: employee?.designation || '',
      department: employee?.department || '',
      phone: employee?.phone || '',
      email: employee?.email || '',
      dateOfBirth: employee?.dateOfBirth ? String(employee.dateOfBirth).slice(0, 10) : '',
      joiningDate: employee?.joiningDate ? String(employee.joiningDate).slice(0, 10) : today(),
      salary: String(employee?.salary ?? 0),
      address: employee?.address || '',
      emergencyContact: employee?.emergencyContact || '',
      notes: employee?.notes || '',
    });
  }, [open, employee]);

  if (!employee) return null;

  const submit = () => {
    if (!form.name.trim() || !form.designation.trim() || !form.phone.trim()) return toast.error('Name, designation and phone are required');
    onSubmit({
      ...form,
      salary: Number(form.salary) || 0,
      dateOfBirth: form.dateOfBirth || null,
      joiningDate: form.joiningDate || null,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={employee._id ? 'Edit Employee' : 'Add Employee'} subtitle="Maintain non-teaching staff records" icon={UserRoundCog} width="max-w-3xl">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} /></Field>
          <Field label="Designation"><input value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} className={inputClass} placeholder="e.g. Accountant" /></Field>
          <Field label="Department"><input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} className={inputClass} placeholder="e.g. Administration" /></Field>
          <Field label="Phone"><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className={inputClass} /></Field>
          <Field label="Email"><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={inputClass} /></Field>
          <Field label="Date of Birth"><input type="date" value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })} className={inputClass} /></Field>
          <Field label="Joining Date"><input type="date" value={form.joiningDate} onChange={(event) => setForm({ ...form, joiningDate: event.target.value })} className={inputClass} /></Field>
          <Field label="Monthly Salary"><input type="number" min="0" value={form.salary} onChange={(event) => setForm({ ...form, salary: event.target.value })} className={inputClass} /></Field>
          <Field label="Emergency Contact"><input value={form.emergencyContact} onChange={(event) => setForm({ ...form, emergencyContact: event.target.value })} className={inputClass} /></Field>
          <Field label="Address"><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} className={inputClass} /></Field>
        </div>
        <Field label="Notes"><textarea rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className={inputClass} /></Field>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={submit} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save Employee'}</button>
        </div>
      </div>
    </Modal>
  );
};

export const AppraisalModal = ({ open, appraisal, person, personType, templates = {}, config = {}, onClose, onSubmit, busy }) => {
  const fallback = useMemo(() => {
    const criteria = personType === 'Teacher'
      ? config.teacherCriteria || templates.Teacher || []
      : config.employeeCriteria || templates.Employee || [];
    return criteria.map((item) => ({
      name: typeof item === 'string' ? item : item.name,
      weight: Number(item.weight) || 1,
    }));
  }, [personType, config.teacherCriteria, config.employeeCriteria, templates.Teacher, templates.Employee]);
  const gradeRules = useMemo(() => config.gradeRules || [], [config.gradeRules]);
  const [form, setForm] = useState({
    evaluationDate: today(),
    period: 'Quarterly',
    evaluatorName: '',
    evaluatorRole: 'Management',
    parameters: fallback.map((item) => ({ name: item.name, rating: 4, weight: item.weight, remarks: '' })),
    remarks: '', strengths: '', improvements: '', goals: '', status: 'Final',
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      evaluationDate: appraisal?.evaluationDate ? String(appraisal.evaluationDate).slice(0, 10) : today(),
      period: appraisal?.period || 'Quarterly',
      evaluatorName: appraisal?.evaluatorName || '',
      evaluatorRole: appraisal?.evaluatorRole || 'Management',
      parameters: appraisal?.parameters?.length
        ? appraisal.parameters.map((item) => ({ name: item.name, rating: Number(item.rating), weight: Number(item.weight ?? 1), remarks: item.remarks || '' }))
        : fallback.map((item) => ({ name: item.name, rating: 4, weight: item.weight, remarks: '' })),
      remarks: appraisal?.remarks || '',
      strengths: appraisal?.strengths || '',
      improvements: appraisal?.improvements || '',
      goals: appraisal?.goals || '',
      status: appraisal?.status || 'Final',
    });
  }, [open, appraisal, fallback]);

  const preview = useMemo(() => {
    const rows = form.parameters.filter((item) => item.name);
    const weight = rows.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
    const score = weight ? rows.reduce((sum, item) => sum + (Number(item.rating) || 0) * (Number(item.weight) || 0), 0) / weight : 0;
    const percentage = round(score / 5 * 100);
    return { score: round(score), percentage, grade: gradeFor(percentage, gradeRules) };
  }, [form.parameters, gradeRules]);

  if (!person) return null;

  const updateParameter = (index, key, value) => {
    const parameters = [...form.parameters];
    parameters[index] = { ...parameters[index], [key]: value };
    setForm({ ...form, parameters });
  };

  const submit = () => {
    const parameters = form.parameters.filter((item) => item.name.trim()).map((item) => ({
      name: item.name.trim(), rating: Number(item.rating), weight: Number(item.weight) || 0, remarks: item.remarks || '',
    }));
    if (!parameters.length) return toast.error('Add at least one evaluation parameter');
    if (parameters.some((item) => item.rating < 1 || item.rating > 5)) return toast.error('Ratings must be between 1 and 5');
    if (parameters.some((item) => item.weight <= 0)) return toast.error('Weights must be greater than zero');
    onSubmit({ ...form, parameters, dateOfBirth: undefined });
  };

  return (
    <Modal open={open} onClose={onClose} title={appraisal?._id ? 'Edit Evaluation' : `Evaluate ${personType}`} subtitle={`${person.name || ''} ${person.employeeId || person.teacherId || ''} · Weighted score with configurable grade rules`} icon={ClipboardCheck} width="max-w-4xl">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <Field label="Evaluation Date"><input type="date" value={form.evaluationDate} onChange={(event) => setForm({ ...form, evaluationDate: event.target.value })} className={inputClass} /></Field>
          <Field label="Period"><select value={form.period} onChange={(event) => setForm({ ...form, period: event.target.value })} className={inputClass}><option>Monthly</option><option>Quarterly</option><option>Half-Yearly</option><option>Annual</option></select></Field>
          <Field label="Evaluator Name"><input value={form.evaluatorName} onChange={(event) => setForm({ ...form, evaluatorName: event.target.value })} className={inputClass} /></Field>
          <Field label="Status"><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={inputClass}><option value="Final">Final</option><option value="Draft">Draft</option></select></Field>
        </div>
        <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] p-3 text-[12px] text-[var(--accent)]">
          <span className="font-semibold">Preview:</span> {preview.score}/5 · {preview.percentage}% · {preview.grade}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[var(--text-primary)]">Evaluation Parameters</p>
            <button type="button" onClick={() => setForm({ ...form, parameters: [...form.parameters, { name: '', rating: 4, weight: 1, remarks: '' }] })} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)]"><Plus size={12} /> Add Parameter</button>
          </div>
          <div className="space-y-2">
            {form.parameters.map((item, index) => (
              <div key={index} className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-3 sm:grid-cols-[1.4fr,0.7fr,0.6fr,1.2fr,auto]">
                <input value={item.name} onChange={(event) => updateParameter(index, 'name', event.target.value)} className={inputClass} placeholder="Parameter name" />
                <select value={item.rating} onChange={(event) => updateParameter(index, 'rating', Number(event.target.value))} className={inputClass} title="Rating out of 5">
                  {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}/5</option>)}
                </select>
                <input type="number" min="1" value={item.weight} onChange={(event) => updateParameter(index, 'weight', Number(event.target.value))} className={inputClass} title="Weight" />
                <input value={item.remarks} onChange={(event) => updateParameter(index, 'remarks', event.target.value)} className={inputClass} placeholder="Remarks (optional)" />
                <button type="button" onClick={() => setForm({ ...form, parameters: form.parameters.filter((_, itemIndex) => itemIndex !== index) })} className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--border-primary)] text-[var(--danger-text)]"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Performance Remarks"><textarea rows={2} value={form.remarks} onChange={(event) => setForm({ ...form, remarks: event.target.value })} className={inputClass} /></Field>
          <Field label="Strengths"><textarea rows={2} value={form.strengths} onChange={(event) => setForm({ ...form, strengths: event.target.value })} className={inputClass} /></Field>
          <Field label="Areas for Improvement"><textarea rows={2} value={form.improvements} onChange={(event) => setForm({ ...form, improvements: event.target.value })} className={inputClass} /></Field>
          <Field label="Goals / Targets"><textarea rows={2} value={form.goals} onChange={(event) => setForm({ ...form, goals: event.target.value })} className={inputClass} /></Field>
        </div>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-[var(--border-primary)] px-4 py-2 text-[12px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          <button onClick={submit} disabled={busy} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save Evaluation'}</button>
        </div>
      </div>
    </Modal>
  );
};
