import { useEffect, useState } from 'react';
import { UserRound, GraduationCap, Wallet, ImagePlus, X } from 'lucide-react';
import { Modal, Field, SectionTitle, inputClass } from './ui';
import { prepareImage } from '../../lib/image';

const GENDERS = ['Male', 'Female', 'Other'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EMPTY_PREVIEW = { studentId: '', admissionNumber: '', rollNumber: '' };

const today = () => new Date().toISOString().slice(0, 10);

const buildInitialForm = (student) => {
  const source = student || {};
  return {
    name: source.name || '',
    fatherName: source.fatherName || '',
    dateOfBirth: source.dateOfBirth ? String(source.dateOfBirth).slice(0, 10) : '',
    gender: source.gender || '',
    studentPhone: source.studentPhone || '',
    parentPhone: source.parentPhone || '',
    address: source.address || '',
    admissionDate: source.admissionDate ? String(source.admissionDate).slice(0, 10) : today(),
    studentId: source.studentId || '',
    admissionNumber: source.admissionNumber || '',
    rollNumber: source.rollNumber || '',
    class: source.class || '',
    section: source.section || '',
    academicYear: source.academicYear || source.academicInfo?.academicYear || String(new Date().getFullYear()),
    monthlyFee: source.monthlyFee ?? '',
    feeConcession: source.feeConcession ?? 0,
    feeNotes: source.feeNotes || '',
    photo: source.photo || '',
    feeMonth: MONTHS[new Date().getMonth()],
    feeYear: new Date().getFullYear(),
    paidCurrentMonth: false,
    hasPreviousDue: false,
    pendingAmount: '',
    pendingDescription: '',
    pendingMonths: '',
  };
};

const StudentFormModal = ({ open, student, meta, onClose, onSubmit, onPreview, busy = false }) => {
  const [form, setForm] = useState(() => buildInitialForm(student));
  const [preview, setPreview] = useState(EMPTY_PREVIEW);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(buildInitialForm(student));
      setPreview(EMPTY_PREVIEW);
    }
  }, [open, student]);

  useEffect(() => {
    if (!open || student || !onPreview || !form.class || !form.section || !String(form.academicYear).trim()) return undefined;
    let cancelled = false;
    setLoadingPreview(true);
    onPreview({ year: String(form.academicYear).trim(), class: form.class, section: form.section })
      .then((data) => {
        if (!cancelled) {
          setPreview({
            studentId: data?.nextStudentId || '',
            admissionNumber: data?.nextAdmissionNumber || '',
            rollNumber: data?.nextRollNumber || '',
          });
        }
      })
      .catch(() => { if (!cancelled) setPreview(EMPTY_PREVIEW); })
      .finally(() => { if (!cancelled) setLoadingPreview(false); });
    return () => { cancelled = true; };
  }, [open, student, onPreview, form.class, form.section, form.academicYear]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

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
      window.alert(error.message || 'Unable to process this image');
    } finally {
      event.target.value = '';
      setProcessingPhoto(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting || busy) return;
    setSubmitting(true);
    try {
      await onSubmit(form);
    } finally {
      setSubmitting(false);
    }
  };

  const availableSections = meta?.sectionsByClass?.[form.class] || meta?.sections || [];
  const generated = {
    studentId: student ? form.studentId : preview.studentId,
    admissionNumber: student ? form.admissionNumber : preview.admissionNumber,
    rollNumber: student ? form.rollNumber : preview.rollNumber,
  };
  const generatedHint = loadingPreview
    ? 'Generating...'
    : generated.studentId || generated.admissionNumber || generated.rollNumber
      ? 'Generated automatically on admission'
      : 'Select class, section and academic year';
  const actionDisabled = submitting || busy;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={student ? 'Edit Student Profile' : 'New Student Admission'}
      subtitle={student ? `Updating ${student.name} · ${student.studentId || 'ID pending'}` : 'IDs are generated securely after class, section and academic year are selected'}
      icon={UserRound}
      width="max-w-4xl"
    >
      <form onSubmit={submit} className="space-y-6">
        <section>
          <SectionTitle>Student Photo Upload</SectionTitle>
          <div className="flex flex-col gap-5 sm:flex-row">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-input)] text-[var(--accent)] shadow-sm">
                {form.photo ? (
                  <img src={form.photo} alt="Profile preview" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus size={28} />
                )}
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
              <Field label="Student Name *"><input required value={form.name} onChange={(e) => update('name', e.target.value)} className={inputClass} placeholder="Full name" /></Field>
              <Field label="Date of Birth"><input type="date" value={form.dateOfBirth} onChange={(e) => update('dateOfBirth', e.target.value)} className={inputClass} /></Field>
              <Field label="Gender *">
                <select required value={form.gender} onChange={(e) => update('gender', e.target.value)} className={inputClass}>
                  <option value="">Select gender</option>
                  {GENDERS.map((gender) => <option key={gender} value={gender}>{gender}</option>)}
                </select>
              </Field>
              <Field label="Address *" className="sm:col-span-2 lg:col-span-3">
                <textarea required rows="2" value={form.address} onChange={(e) => update('address', e.target.value)} className={`${inputClass} resize-none`} placeholder="Complete residential address" />
              </Field>
              <Field label="Father Name *"><input required value={form.fatherName} onChange={(e) => update('fatherName', e.target.value)} className={inputClass} placeholder="Father / guardian name" /></Field>
              <Field label="Contact Number"><input value={form.studentPhone} onChange={(e) => update('studentPhone', e.target.value)} className={inputClass} placeholder="03xx-xxxxxxx" /></Field>
              <Field label="Parent Contact *"><input required value={form.parentPhone} onChange={(e) => update('parentPhone', e.target.value)} className={inputClass} placeholder="03xx-xxxxxxx" /></Field>
            </div>
          </div>
        </section>

        <section>
          <SectionTitle icon={<GraduationCap size={16} />}>Admission &amp; Class Details</SectionTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Admission Date *"><input required type="date" value={form.admissionDate} onChange={(e) => update('admissionDate', e.target.value)} className={inputClass} /></Field>
            <Field label="Select Class *">
              <select required value={form.class} onChange={(e) => {
                setForm((prev) => ({ ...prev, class: e.target.value, section: '' }));
                setPreview(EMPTY_PREVIEW);
              }} className={inputClass}>
                <option value="">Select class</option>
                {(meta?.classes || []).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Select Section *">
              <select required disabled={!form.class} value={form.section} onChange={(e) => update('section', e.target.value)} className={inputClass}>
                <option value="">{form.class ? 'Select section' : 'Select class first'}</option>
                {availableSections.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Academic Year *" hint="Required before ID generation">
              <input required type="number" min="2000" max="2100" value={form.academicYear} onChange={(e) => update('academicYear', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Student ID" hint={generatedHint}>
              <input readOnly value={generated.studentId} className={`${inputClass} opacity-70`} />
            </Field>
            <Field label="Admission Number" hint={generatedHint}>
              <input readOnly value={generated.admissionNumber} className={`${inputClass} opacity-70`} />
            </Field>
            <Field label="Roll Number" hint="Unique per class, section and academic year">
              <input readOnly value={generated.rollNumber} className={`${inputClass} opacity-70`} />
            </Field>
          </div>
        </section>

        <section>
          <SectionTitle icon={<Wallet size={16} />}>Fee Details</SectionTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Monthly Fee (PKR) *"><input required type="number" min="0" value={form.monthlyFee} onChange={(e) => update('monthlyFee', e.target.value)} className={inputClass} /></Field>
            <Field label="Concession (PKR)"><input type="number" min="0" value={form.feeConcession} onChange={(e) => update('feeConcession', e.target.value)} className={inputClass} /></Field>
            <Field label="Fee Month"><select value={form.feeMonth} onChange={(e) => update('feeMonth', e.target.value)} className={inputClass}>{MONTHS.map((month) => <option key={month}>{month}</option>)}</select></Field>
            <Field label="Fee Year"><input type="number" value={form.feeYear} onChange={(e) => update('feeYear', Number(e.target.value))} className={inputClass} /></Field>
            <Field label="Fee Notes" className="sm:col-span-2 lg:col-span-4"><input value={form.feeNotes} onChange={(e) => update('feeNotes', e.target.value)} className={inputClass} placeholder="Optional payment instructions or remarks" /></Field>
          </div>

          <div className="mt-4 space-y-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-4">
            <label className="flex items-center gap-3 text-[13px] font-medium text-[var(--text-primary)]">
              <input type="checkbox" checked={form.paidCurrentMonth} onChange={(e) => update('paidCurrentMonth', e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
              Current month fee already paid
            </label>
            <label className="flex items-center gap-3 text-[13px] font-medium text-[var(--text-primary)]">
              <input type="checkbox" checked={form.hasPreviousDue} onChange={(e) => update('hasPreviousDue', e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
              Add previous unpaid dues
            </label>
            {form.hasPreviousDue && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Total Due (PKR)"><input type="number" min="0" value={form.pendingAmount} onChange={(e) => update('pendingAmount', e.target.value)} className={inputClass} /></Field>
                <Field label="Months"><input type="number" min="1" value={form.pendingMonths} onChange={(e) => update('pendingMonths', e.target.value)} className={inputClass} placeholder="e.g. 2" /></Field>
                <Field label="Description"><input value={form.pendingDescription} onChange={(e) => update('pendingDescription', e.target.value)} className={inputClass} /></Field>
              </div>
            )}
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border-primary)] pt-5 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-5 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]">
            Cancel
          </button>
          <button type="submit" disabled={actionDisabled} className="rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-6 py-2.5 text-[13px] font-semibold text-white shadow-[0_8px_20px_rgba(124,58,237,0.25)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
            {actionDisabled ? 'Please wait...' : student ? 'Save Changes' : 'Admit Student'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default StudentFormModal;
