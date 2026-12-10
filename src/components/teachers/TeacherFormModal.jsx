import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { UserRound, GraduationCap, Wallet, ImagePlus, X, Plus, Trash2 } from 'lucide-react';
import { Modal, Field, SectionTitle, inputClass } from './ui';
import { prepareImage } from '../../lib/image';

const GENDERS = ['Male', 'Female', 'Other'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EMPTY_TIMETABLE_META = {
  periods: [],
  classes: [],
  sections: [],
  sectionsByClass: {},
  subjects: [],
  teachers: [],
  currentYear: new Date().getFullYear(),
};
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const today = () => new Date().toISOString().slice(0, 10);
const emptyQualification = () => ({ degree: '', institute: '', year: '', result: '', notes: '' });
const makeKey = () => `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const emptyAssignment = () => ({ key: makeKey(), _id: '', className: '', section: '', subject: '', period: '', academicYear: '' });
const assignmentFrom = (source = {}) => ({
  key: makeKey(),
  _id: source._id || '',
  className: source.className || source.class || '',
  section: source.section || '',
  subject: source.subject || '',
  period: source.period || '',
  academicYear: source.academicYear || '',
});

const withCurrent = (options, value) => {
  const list = Array.isArray(options) ? options.map((option) => String(option)).filter(Boolean) : [];
  const current = String(value || '').trim();
  return current && !list.includes(current) ? [...list, current] : list;
};

const buildInitialForm = (teacher, meta) => {
  const source = teacher || {};
  const qualifications = Array.isArray(source.qualifications) && source.qualifications.length
    ? source.qualifications.map((row) => ({ ...emptyQualification(), ...row }))
    : [emptyQualification()];
  return {
    name: source.name || '',
    fatherName: source.fatherName || '',
    teacherId: source.teacherId || meta?.nextTeacherId || '',
    gender: source.gender || '',
    phone: source.phone || '',
    email: source.email || '',
    emergencyContact: source.emergencyContact || '',
    joiningDate: source.joiningDate ? String(source.joiningDate).slice(0, 10) : today(),
    address: source.address || '',
    photo: source.photo || '',
    experience: source.experience || '',
    notes: source.notes || '',
    qualifications,
    assignments: [],
    academicYear: EMPTY_TIMETABLE_META.currentYear,
    salary: source.salary ?? '',
    salaryDueDay: source.salaryDueDay ?? 1,
    bankName: source.salaryDetails?.bankName || '',
    accountNumber: source.salaryDetails?.accountNumber || '',
    ifsc: source.salaryDetails?.ifsc || '',
    branchCode: source.salaryDetails?.branchCode || '',
    paymentMethod: source.salaryDetails?.paymentMethod || '',
    allowances: source.salaryDetails?.allowances ?? 0,
    salaryNotes: source.salaryDetails?.notes || '',
    salaryMonth: MONTHS[new Date().getMonth()],
    salaryYear: new Date().getFullYear(),
    paidCurrentMonth: false,
    hasPreviousDue: false,
    pendingAmount: '',
    pendingMonths: '',
  };
};

const TeacherFormModal = ({ open, teacher, meta, onClose, onSubmit }) => {
  const [form, setForm] = useState(() => buildInitialForm(teacher, meta));
  const [timetableMeta, setTimetableMeta] = useState(EMPTY_TIMETABLE_META);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const academicYear = String(timetableMeta.currentYear || new Date().getFullYear());

  useEffect(() => {
    if (open) setForm(buildInitialForm(teacher, meta));
  }, [open, teacher, meta]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setLoadingSchedule(true);
    const load = async () => {
      try {
        const requests = [axios.get('/api/timetable/meta', { headers: authHeaders() })];
        if (teacher?._id) requests.push(axios.get(`/api/timetable/teacher/${teacher._id}`, { headers: authHeaders() }));
        const [metaRes, scheduleRes] = await Promise.all(requests);
        if (!active) return;
        const nextMeta = { ...EMPTY_TIMETABLE_META, ...(metaRes.data || {}) };
        setTimetableMeta(nextMeta);
        setForm((prev) => ({
          ...prev,
          academicYear: nextMeta.currentYear || new Date().getFullYear(),
          assignments: Array.isArray(scheduleRes?.data) ? scheduleRes.data.map(assignmentFrom) : prev.assignments,
        }));
      } catch (error) {
        if (active) toast.error('Unable to load teaching schedule options');
      } finally {
        if (active) setLoadingSchedule(false);
      }
    };
    load();
    return () => { active = false; };
  }, [open, teacher]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const updateAssignment = (key, field, value) => setForm((prev) => ({
    ...prev,
    assignments: prev.assignments.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
  }));

  const addAssignment = () => setForm((prev) => ({ ...prev, assignments: [...prev.assignments, emptyAssignment()] }));

  const removeAssignment = (key) => setForm((prev) => ({
    ...prev,
    assignments: prev.assignments.filter((row) => row.key !== key),
  }));

  const captureTeacherSave = () => {
    let teacherId = String(teacher?._id || '');
    let failed = false;
    const isTeacherMutation = (config) => {
      const url = String(config?.url || '');
      const method = String(config?.method || '').toLowerCase();
      const direct = url === '/api/teachers' || /^\/api\/teachers\/[^/?]+(?:\?.*)?$/.test(url);
      return direct && (method === 'post' || method === 'put');
    };
    const interceptor = axios.interceptors.response.use(
      (response) => {
        if (isTeacherMutation(response.config)) {
          teacherId = String(response.data?._id || '') || teacherId;
        }
        return response;
      },
      (error) => {
        if (isTeacherMutation(error.config)) failed = true;
        return Promise.reject(error);
      },
    );
    return {
      finish: () => {
        axios.interceptors.response.eject(interceptor);
        return { teacherId, failed };
      },
    };
  };

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const prepared = await prepareImage(file, { maxDimension: 768, maxBytes: 250 * 1024 });
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('This image could not be read'));
        reader.readAsDataURL(prepared);
      });
      update('photo', dataUrl);
    } catch (error) {
      toast.error(error.message || 'Unable to process this image');
    } finally {
      event.target.value = '';
      setProcessingPhoto(false);
    }
  };

  const updateQualification = (index, key, value) => {
    setForm((prev) => ({
      ...prev,
      qualifications: prev.qualifications.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.fatherName.trim() || !form.phone.trim()) {
      return toast.error('Name, father name and phone are required');
    }
    const assignments = form.assignments.map((row) => ({
      ...(row._id ? { _id: row._id } : {}),
      className: String(row.className || '').trim(),
      section: String(row.section || '').trim(),
      subject: String(row.subject || '').trim(),
      period: String(row.period || '').trim(),
      academicYear: String(row.academicYear || academicYear),
    }));
    if (assignments.some((row) => !row.className || !row.section || !row.subject || !row.period || !row.academicYear)) {
      return toast.error('Complete every teaching schedule row');
    }

    setSaving(true);
    const capture = captureTeacherSave();
    let saved;
    let result;
    try {
      result = await onSubmit({ ...form, assignments, academicYear });
      saved = capture.finish();
    } catch (error) {
      capture.finish();
      setSaving(false);
      return toast.error(error.response?.data?.message || error.message || 'Unable to save teacher');
    }
    if (saved.failed) {
      setSaving(false);
      return undefined;
    }
    const returnedId = typeof result === 'string'
      ? result
      : (result?._id || result?.teacher?._id || result?.teacherId || '');
    const teacherId = String(returnedId || saved.teacherId || '');

    try {
      if (!teacherId) throw new Error('Unable to identify the saved teacher');
      await axios.put(`/api/teachers/${teacherId}`, {
        salaryDetails: {
          bankName: form.bankName,
          accountNumber: form.accountNumber,
          ifsc: form.ifsc,
          branchCode: form.branchCode,
          paymentMethod: form.paymentMethod,
          allowances: Number(form.allowances) || 0,
          notes: form.salaryNotes,
        },
      }, { headers: authHeaders() });
      await axios.put(`/api/timetable/teacher/${teacherId}`, {
        assignments,
        academicYear,
        note: String(form.notes || ''),
      }, { headers: authHeaders() });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to save teaching schedule');
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={teacher ? 'Edit Teacher Record' : 'Add New Teacher'}
      subtitle={teacher ? `Updating ${teacher.name} · ${teacher.teacherId || 'ID pending'}` : `Auto ID ${meta?.nextTeacherId || '—'}`}
      icon={UserRound}
      width="max-w-5xl"
    >
      <form onSubmit={submit} className="space-y-6">
        <section>
          <SectionTitle>Profile &amp; Contact</SectionTitle>
          <div className="flex flex-col gap-5 sm:flex-row">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-input)] text-[var(--accent)] shadow-sm">
                {form.photo ? <img src={form.photo} alt="Profile preview" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <ImagePlus size={28} />}
              </div>
              <label className="cursor-pointer rounded-full border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]">
                {processingPhoto ? 'Processing...' : 'Upload photo'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" disabled={processingPhoto} className="hidden" onChange={handlePhoto} />
              </label>
              {form.photo && (
                <button type="button" onClick={() => update('photo', '')} className="flex items-center gap-1 text-[11px] text-[var(--danger-text)]">
                  <X size={12} /> Remove
                </button>
              )}
            </div>
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Teacher Name *"><input required value={form.name} onChange={(event) => update('name', event.target.value)} className={inputClass} placeholder="Full name" /></Field>
              <Field label="Father Name *"><input required value={form.fatherName} onChange={(event) => update('fatherName', event.target.value)} className={inputClass} placeholder="Father's name" /></Field>
              <Field label="Teacher ID" hint="Generated automatically"><input readOnly value={form.teacherId} className={`${inputClass} opacity-70`} /></Field>
              <Field label="Gender *">
                <select required value={form.gender} onChange={(event) => update('gender', event.target.value)} className={inputClass}>
                  <option value="">Select gender</option>
                  {GENDERS.map((gender) => <option key={gender} value={gender}>{gender}</option>)}
                </select>
              </Field>
              <Field label="Contact Number *"><input required value={form.phone} onChange={(event) => update('phone', event.target.value)} className={inputClass} placeholder="03xx-xxxxxxx" /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} className={inputClass} placeholder="optional@school.com" /></Field>
              <Field label="Emergency Contact"><input value={form.emergencyContact} onChange={(event) => update('emergencyContact', event.target.value)} className={inputClass} /></Field>
              <Field label="Joining Date *"><input required type="date" value={form.joiningDate} onChange={(event) => update('joiningDate', event.target.value)} className={inputClass} /></Field>
              <Field label="Experience"><input value={form.experience} onChange={(event) => update('experience', event.target.value)} className={inputClass} placeholder="e.g. 5 years teaching" /></Field>
              <Field label="Notes"><input value={form.notes} onChange={(event) => update('notes', event.target.value)} className={inputClass} /></Field>
              <Field label="Address" className="sm:col-span-2 lg:col-span-3">
                <textarea rows="2" value={form.address} onChange={(event) => update('address', event.target.value)} className={`${inputClass} resize-none`} placeholder="Complete residential address" />
              </Field>
            </div>
          </div>
        </section>

        <section>
          <SectionTitle icon={<GraduationCap size={16} />}>Qualification</SectionTitle>
          <div className="space-y-3">
            {form.qualifications.map((row, index) => (
              <div key={index} className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-3 sm:grid-cols-2 lg:grid-cols-5">
                <Field label="Degree"><input value={row.degree} onChange={(event) => updateQualification(index, 'degree', event.target.value)} className={inputClass} placeholder="M.Ed, MA..." /></Field>
                <Field label="Institute"><input value={row.institute} onChange={(event) => updateQualification(index, 'institute', event.target.value)} className={inputClass} /></Field>
                <Field label="Year"><input value={row.year} onChange={(event) => updateQualification(index, 'year', event.target.value)} className={inputClass} /></Field>
                <Field label="Result"><input value={row.result} onChange={(event) => updateQualification(index, 'result', event.target.value)} className={inputClass} /></Field>
                <Field label="Notes"><input value={row.notes} onChange={(event) => updateQualification(index, 'notes', event.target.value)} className={inputClass} /></Field>
                {form.qualifications.length > 1 && (
                  <button type="button" onClick={() => setForm((prev) => ({ ...prev, qualifications: prev.qualifications.filter((_, rowIndex) => rowIndex !== index) }))} className="inline-flex items-center gap-1 justify-self-start text-[11px] font-semibold text-[var(--danger-text)]">
                    <Trash2 size={12} /> Remove
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setForm((prev) => ({ ...prev, qualifications: [...prev.qualifications, emptyQualification()] }))} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]">
              <Plus size={14} /> Add Qualification
            </button>
          </div>
        </section>

        <section>
          <SectionTitle icon={<GraduationCap size={16} />}>Teaching Schedule</SectionTitle>
          <p className="mb-3 text-[11px] text-[var(--text-muted)]">Academic year {academicYear} · add one row per class, section and period</p>
          <div className="space-y-3">
            {loadingSchedule && <p className="text-[12px] text-[var(--text-muted)]">Loading schedule options...</p>}
            {!loadingSchedule && form.assignments.length === 0 && (
              <p className="rounded-2xl border border-dashed border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-4 text-[12px] text-[var(--text-muted)]">
                No classes assigned yet. Add a row to build this teacher&apos;s timetable.
              </p>
            )}
            {form.assignments.map((row) => (
              <div key={row.key} className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/50 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Class">
                  <select value={row.className} onChange={(event) => updateAssignment(row.key, 'className', event.target.value)} className={inputClass}>
                    <option value="">Select class</option>
                    {withCurrent(timetableMeta.classes, row.className).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </Field>
                <Field label="Section">
                  <select value={row.section} onChange={(event) => updateAssignment(row.key, 'section', event.target.value)} className={inputClass}>
                    <option value="">Select section</option>
                    {withCurrent(timetableMeta.sectionsByClass?.[row.className] || timetableMeta.sections, row.section).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </Field>
                <Field label="Period">
                  <select value={row.period} onChange={(event) => updateAssignment(row.key, 'period', event.target.value)} className={inputClass}>
                    <option value="">Select period</option>
                    {withCurrent(timetableMeta.periods, row.period).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </Field>
                <Field label="Subject">
                  <select value={row.subject} onChange={(event) => updateAssignment(row.key, 'subject', event.target.value)} className={inputClass}>
                    <option value="">Select subject</option>
                    {withCurrent(timetableMeta.subjects, row.subject).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </Field>
                <button type="button" onClick={() => removeAssignment(row.key)} className="inline-flex items-center gap-1 justify-self-start text-[11px] font-semibold text-[var(--danger-text)]">
                  <Trash2 size={12} /> Remove Row
                </button>
              </div>
            ))}
            <button type="button" onClick={addAssignment} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[12px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]">
              <Plus size={14} /> Add Assignment
            </button>
          </div>
        </section>

        <section>
          <SectionTitle icon={<Wallet size={16} />}>Salary Details</SectionTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Monthly Salary (PKR) *"><input required type="number" min="0" value={form.salary} onChange={(event) => update('salary', event.target.value)} className={inputClass} /></Field>
            <Field label="Salary Due Day (1-28)"><input type="number" min="1" max="28" value={form.salaryDueDay} onChange={(event) => update('salaryDueDay', event.target.value)} className={inputClass} /></Field>
            <Field label="Allowances (PKR)"><input type="number" min="0" value={form.allowances} onChange={(event) => update('allowances', event.target.value)} className={inputClass} /></Field>
            <Field label="Bank Name"><input value={form.bankName} onChange={(event) => update('bankName', event.target.value)} className={inputClass} /></Field>
            <Field label="Account Number"><input value={form.accountNumber} onChange={(event) => update('accountNumber', event.target.value)} className={inputClass} /></Field>
            <Field label="IFSC Code"><input value={form.ifsc} onChange={(event) => update('ifsc', event.target.value)} className={inputClass} /></Field>
            <Field label="Branch Code"><input value={form.branchCode} onChange={(event) => update('branchCode', event.target.value)} className={inputClass} /></Field>
            <Field label="Payment Method"><input value={form.paymentMethod} onChange={(event) => update('paymentMethod', event.target.value)} className={inputClass} placeholder="Bank transfer, cash..." /></Field>
            <Field label="Salary Notes" className="sm:col-span-2 lg:col-span-4"><input value={form.salaryNotes} onChange={(event) => update('salaryNotes', event.target.value)} className={inputClass} /></Field>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-4 sm:grid-cols-2">
            <Field label="Salary Month"><select value={form.salaryMonth} onChange={(event) => update('salaryMonth', event.target.value)} className={inputClass}>{MONTHS.map((month) => <option key={month}>{month}</option>)}</select></Field>
            <Field label="Salary Year"><input type="number" value={form.salaryYear} onChange={(event) => update('salaryYear', Number(event.target.value))} className={inputClass} /></Field>
          </div>
          <div className="mt-3 space-y-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-4">
            <label className="flex items-center gap-3 text-[13px] font-medium text-[var(--text-primary)]">
              <input type="checkbox" checked={form.paidCurrentMonth} onChange={(event) => update('paidCurrentMonth', event.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
              Current month salary already paid
            </label>
            <label className="flex items-center gap-3 text-[13px] font-medium text-[var(--text-primary)]">
              <input type="checkbox" checked={form.hasPreviousDue} onChange={(event) => update('hasPreviousDue', event.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
              Add previous unpaid dues
            </label>
            {form.hasPreviousDue && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Total Due (PKR)"><input type="number" min="0" value={form.pendingAmount} onChange={(event) => update('pendingAmount', event.target.value)} className={inputClass} /></Field>
                <Field label="Months"><input type="number" min="1" value={form.pendingMonths} onChange={(event) => update('pendingMonths', event.target.value)} className={inputClass} placeholder="e.g. 2" /></Field>
              </div>
            )}
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border-primary)] pt-5 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-5 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-6 py-2.5 text-[13px] font-semibold text-white shadow-[0_8px_20px_rgba(124,58,237,0.25)] transition hover:opacity-90 disabled:opacity-60">
            {saving ? 'Saving...' : (teacher ? 'Save Changes' : 'Add Teacher')}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default TeacherFormModal;
