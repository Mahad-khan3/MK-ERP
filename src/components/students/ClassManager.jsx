import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { School, Plus, Trash2, BookOpen, Users } from 'lucide-react';
import { Field, SectionTitle, Pill, inputClass, EmptyState, ConfirmDialog } from './ui';

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const TERMS = ['Annual', 'Term 1', 'Term 2', 'Term 3', 'Half Yearly'];
const EMPTY_TIMETABLE_META = {
  periods: [],
  classes: [],
  sections: [],
  sectionsByClass: {},
  subjects: [],
  teachers: [],
  currentYear: new Date().getFullYear(),
};
const emptyClassForm = () => ({ name: '', displayName: '', classTeacher: '', sections: [] });

const ClassManager = ({ configs, classes, sections, sectionsByClass, onRefresh }) => {
  const [view, setView] = useState('classes');
  const [busy, setBusy] = useState(false);
  const [newClass, setNewClass] = useState(emptyClassForm);
  const [sectionDraft, setSectionDraft] = useState({});
  const [syllabusClass, setSyllabusClass] = useState('');
  const [syllabusEntries, setSyllabusEntries] = useState([]);
  const [newSyllabus, setNewSyllabus] = useState({ subject: '', title: '', description: '', term: 'Annual', materialUrl: '' });
  const [confirm, setConfirm] = useState(null);
  const [timetableMeta, setTimetableMeta] = useState(EMPTY_TIMETABLE_META);
  const [timetableLoading, setTimetableLoading] = useState(true);
  const [timetableError, setTimetableError] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [assignmentRows, setAssignmentRows] = useState([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [assignmentsError, setAssignmentsError] = useState('');
  const assignmentSeq = useRef(0);

  const loadTimetableMeta = useCallback(async () => {
    setTimetableLoading(true);
    setTimetableError('');
    try {
      const res = await axios.get('/api/timetable/meta', { headers: authHeaders() });
      setTimetableMeta({ ...EMPTY_TIMETABLE_META, ...(res.data || {}) });
    } catch (error) {
      setTimetableError('Unable to load timetable options');
      toast.error('Unable to load timetable options');
    } finally {
      setTimetableLoading(false);
    }
  }, []);

  useEffect(() => { loadTimetableMeta(); }, [loadTimetableMeta]);

  const execute = async (task, message) => {
    setBusy(true);
    try {
      await task();
      toast.success(message);
      await onRefresh();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const classOptions = useMemo(() => Array.from(new Set([
    ...(classes || []),
    ...(timetableMeta.classes || []),
    ...(configs || []).map((item) => item.name),
  ])).filter(Boolean), [classes, timetableMeta.classes, configs]);

  const allSections = useMemo(() => Array.from(new Set([
    ...(sections || []),
    ...(timetableMeta.sections || []),
    ...(configs || []).flatMap((item) => (item.sections || []).map((section) => section.name)),
  ])).filter(Boolean), [sections, timetableMeta.sections, configs]);

  const sectionsFor = (className) => {
    const name = String(className || '').trim();
    const mapped = sectionsByClass?.[name] || timetableMeta.sectionsByClass?.[name] || [];
    const configured = (configs || []).find((item) => item.name === name)?.sections || [];
    return Array.from(new Set([...mapped, ...configured.map((section) => section.name)])).filter(Boolean);
  };

  const formSections = (() => {
    const matched = newClass.name.trim() ? sectionsFor(newClass.name.trim()) : [];
    return matched.length ? matched : allSections;
  })();
  const assignmentSections = sectionsFor(selectedClass || newClass.name.trim());
  const academicYear = String(timetableMeta.currentYear || new Date().getFullYear());

  const teacherLabel = (teacher) => {
    if (!teacher) return '—';
    if (typeof teacher === 'object') return teacher.name || teacher.teacherId || '—';
    return timetableMeta.teachers.find((item) => item._id === teacher)?.name || String(teacher);
  };

  const makeAssignmentRow = (source = {}) => {
    const teacherId = source.teacher && typeof source.teacher === 'object' ? source.teacher._id : source.teacher;
    return {
      key: `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      _id: source._id || '',
      subject: source.subject || timetableMeta.subjects[0] || '',
      period: source.period || timetableMeta.periods[0] || '',
      teacher: teacherId || timetableMeta.teachers[0]?._id || '',
      section: source.section || assignmentSections[0] || '',
    };
  };

  const loadAssignments = async (className) => {
    const name = String(className || '').trim();
    const seq = assignmentSeq.current + 1;
    assignmentSeq.current = seq;
    setSelectedClass(name);
    setAssignments([]);
    setAssignmentRows([]);
    setAssignmentsError('');
    if (!name) return;
    setAssignmentsLoading(true);
    try {
      const res = await axios.get(`/api/timetable?class=${encodeURIComponent(name)}`, { headers: authHeaders() });
      if (seq !== assignmentSeq.current) return;
      const rows = Array.isArray(res.data) ? res.data : [];
      setAssignments(rows);
      setAssignmentRows(rows.map((row) => makeAssignmentRow(row)));
    } catch (error) {
      if (seq !== assignmentSeq.current) return;
      setAssignmentsError('Unable to load class timetable');
      toast.error('Unable to load class timetable');
    } finally {
      if (seq === assignmentSeq.current) setAssignmentsLoading(false);
    }
  };

  const createClass = () => {
    const name = newClass.name.trim();
    if (!name) return toast.error('Class name is required');
    const payload = {
      name,
      displayName: newClass.displayName.trim(),
      classTeacher: newClass.classTeacher.trim(),
      ...(newClass.sections.length ? { sections: newClass.sections.map((section) => ({ name: section })) } : {}),
    };
    execute(async () => {
      await axios.post('/api/students/classes', payload, { headers: authHeaders() });
      setNewClass(emptyClassForm());
      setSelectedClass(name);
      setAssignments([]);
      setAssignmentsError('');
      await loadTimetableMeta();
    }, 'Class created');
  };

  const addSection = (configId) => {
    const name = (sectionDraft[configId] || '').trim();
    if (!name) return toast.error('Section name is required');
    execute(async () => {
      await axios.post(`/api/students/classes/${configId}/sections`, { name }, { headers: authHeaders() });
      setSectionDraft((prev) => ({ ...prev, [configId]: '' }));
      await loadTimetableMeta();
    }, 'Section added');
  };

  const removeSection = (configId, name) => execute(async () => {
    await axios.delete(`/api/students/classes/${configId}/sections/${encodeURIComponent(name)}`, { headers: authHeaders() });
    await loadTimetableMeta();
  }, 'Section removed');

  const toggleFormSection = (name) => setNewClass((prev) => ({
    ...prev,
    sections: prev.sections.includes(name) ? prev.sections.filter((section) => section !== name) : [...prev.sections, name],
  }));

  const updateAssignmentRow = (key, field, value) => setAssignmentRows((prev) => (
    prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
  ));

  const addAssignmentRow = () => setAssignmentRows((prev) => [...prev, makeAssignmentRow()]);

  const removeAssignmentRow = (key) => setAssignmentRows((prev) => prev.filter((row) => row.key !== key));

  const saveAssignments = () => {
    const className = selectedClass || newClass.name.trim();
    if (!className) return toast.error('Select a class');
    if (assignmentRows.some((row) => !row.subject || !row.period || !row.teacher || !row.section)) {
      return toast.error('Complete every assignment row');
    }
    const payload = assignmentRows.map((row) => ({
      ...(row._id ? { _id: row._id } : {}),
      className,
      section: row.section,
      subject: row.subject,
      period: row.period,
      teacher: row.teacher,
      academicYear,
    }));
    execute(async () => {
      const res = await axios.put(`/api/timetable/class/${encodeURIComponent(className)}`, { assignments: payload, academicYear }, { headers: authHeaders() });
      const rows = Array.isArray(res.data?.assignments) ? res.data.assignments : [];
      setAssignments(rows);
      setAssignmentRows(rows.map((row) => makeAssignmentRow(row)));
    }, 'Timetable saved');
  };

  const loadSyllabus = async (className) => {
    setSyllabusClass(className);
    setSyllabusEntries([]);
    if (!className) return;
    try {
      const res = await axios.get(`/api/students/syllabus/${encodeURIComponent(className)}`, { headers: authHeaders() });
      setSyllabusEntries(res.data?.entries || []);
    } catch (error) {
      toast.error('Unable to load syllabus');
    }
  };

  const addSyllabus = () => {
    if (!syllabusClass || !newSyllabus.subject.trim() || !newSyllabus.title.trim()) return toast.error('Select a class and fill subject/title');
    execute(async () => {
      const res = await axios.post(`/api/students/syllabus/${encodeURIComponent(syllabusClass)}`, newSyllabus, { headers: authHeaders() });
      setSyllabusEntries(res.data || []);
      setNewSyllabus({ subject: '', title: '', description: '', term: 'Annual', materialUrl: '' });
    }, 'Syllabus entry added');
  };

  const removeSyllabus = (entryId) => execute(async () => {
    const res = await axios.delete(`/api/students/syllabus/${encodeURIComponent(syllabusClass)}/${entryId}`, { headers: authHeaders() });
    setSyllabusEntries(res.data || []);
  }, 'Syllabus entry removed');

  return (
    <div className="space-y-5">
      <div className="flex gap-1.5 rounded-xl bg-[var(--bg-input)] p-1.5">
        <button onClick={() => setView('classes')} className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-semibold transition ${view === 'classes' ? 'bg-[var(--bg-card-solid)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)]'}`}><School size={14} /> Classes &amp; Sections</button>
        <button onClick={() => setView('syllabus')} className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-semibold transition ${view === 'syllabus' ? 'bg-[var(--bg-card-solid)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)]'}`}><BookOpen size={14} /> Class-wise Syllabus</button>
      </div>

      {view === 'classes' ? (
        <>
          <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
            <SectionTitle>Add New Class</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Class Name *"><input value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} className={inputClass} placeholder="e.g. Class 11" /></Field>
              <Field label="Display Name"><input value={newClass.displayName} onChange={(e) => setNewClass({ ...newClass, displayName: e.target.value })} className={inputClass} placeholder="Optional" /></Field>
              <Field label="Class Teacher"><input value={newClass.classTeacher} onChange={(e) => setNewClass({ ...newClass, classTeacher: e.target.value })} className={inputClass} /></Field>
              <Field label="Sections" className="sm:col-span-2 lg:col-span-3">
                <div className="flex flex-wrap gap-2">
                  {formSections.map((section) => (
                    <label key={section} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[11px] font-medium ${newClass.sections.includes(section) ? 'border-[var(--accent-border)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-[var(--border-primary)] bg-[var(--bg-input)] text-[var(--text-secondary)]'}`}>
                      <input type="checkbox" checked={newClass.sections.includes(section)} onChange={() => toggleFormSection(section)} className="accent-[var(--accent)]" /> {section}
                    </label>
                  ))}
                  {!formSections.length && <span className="text-[11px] text-[var(--text-muted)]">No sections available</span>}
                </div>
              </Field>
            </div>
            <button onClick={createClass} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"><Plus size={14} /> Create Class</button>

            <div className="mt-5 border-t border-[var(--border-primary)] pt-5">
              <SectionTitle>Subject/Period Assignment</SectionTitle>
              {timetableLoading ? (
                <p className="py-10 text-center text-[12px] text-[var(--text-muted)]">Loading timetable options...</p>
              ) : timetableError ? (
                <div className="py-8 text-center">
                  <p className="text-[12px] text-[var(--danger-text)]">{timetableError}</p>
                  <button onClick={loadTimetableMeta} className="mt-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-light)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent)]">Retry</button>
                </div>
              ) : (
                <>
                  <Field label="Select Class" hint="Choose an existing class to load and update its timetable." className="mb-4 max-w-sm">
                    <select value={selectedClass} onChange={(e) => loadAssignments(e.target.value)} className={inputClass}>
                      <option value="">Select class</option>
                      {classOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </Field>

                  <div className="space-y-2">
                    {assignmentRows.map((row, index) => (
                      <div key={row.key} className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/40 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                        <Field label={`Subject ${index + 1}`}>
                          <select value={row.subject} onChange={(e) => updateAssignmentRow(row.key, 'subject', e.target.value)} className={inputClass}>
                            <option value="">Select subject</option>
                            {timetableMeta.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                            {row.subject && !timetableMeta.subjects.includes(row.subject) && <option value={row.subject}>{row.subject}</option>}
                          </select>
                        </Field>
                        <Field label="Period">
                          <select value={row.period} onChange={(e) => updateAssignmentRow(row.key, 'period', e.target.value)} className={inputClass}>
                            <option value="">Select period</option>
                            {timetableMeta.periods.map((period) => <option key={period} value={period}>{period}</option>)}
                            {row.period && !timetableMeta.periods.includes(row.period) && <option value={row.period}>{row.period}</option>}
                          </select>
                        </Field>
                        <Field label="Teacher">
                          <select value={row.teacher} onChange={(e) => updateAssignmentRow(row.key, 'teacher', e.target.value)} className={inputClass}>
                            <option value="">Select teacher</option>
                            {timetableMeta.teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name}{teacher.teacherId ? ` · ${teacher.teacherId}` : ''}</option>)}
                            {row.teacher && !timetableMeta.teachers.some((teacher) => teacher._id === row.teacher) && <option value={row.teacher}>{teacherLabel(row.teacher)}</option>}
                          </select>
                        </Field>
                        <Field label="Section">
                          <select value={row.section} onChange={(e) => updateAssignmentRow(row.key, 'section', e.target.value)} className={inputClass}>
                            <option value="">Select section</option>
                            {assignmentSections.map((section) => <option key={section} value={section}>{section}</option>)}
                            {row.section && !assignmentSections.includes(row.section) && <option value={row.section}>{row.section}</option>}
                          </select>
                        </Field>
                        <div className="flex items-end justify-end">
                          <button onClick={() => removeAssignmentRow(row.key)} className="rounded-lg p-2.5 text-[var(--danger-text)] transition hover:bg-[var(--danger-bg)]" aria-label="Remove assignment"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    ))}
                    {!assignmentRows.length && <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">No assignments yet. Add rows for the subjects and periods this class needs.</p>}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={addAssignmentRow} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] px-4 py-2.5 text-[12px] font-semibold text-[var(--accent)] transition hover:opacity-80 disabled:opacity-50"><Plus size={14} /> Add Assignment</button>
                    <button onClick={saveAssignments} disabled={busy || !selectedClass} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"><BookOpen size={14} /> Save Timetable</button>
                  </div>

                  <div className="mt-5 border-t border-[var(--border-primary)] pt-5">
                    <SectionTitle>{selectedClass ? `Current Timetable · ${selectedClass}` : 'Current Timetable'}</SectionTitle>
                    {!selectedClass ? (
                      <p className="py-8 text-center text-[12px] text-[var(--text-muted)]">Select a class to view its timetable.</p>
                    ) : assignmentsLoading ? (
                      <p className="py-8 text-center text-[12px] text-[var(--text-muted)]">Loading timetable...</p>
                    ) : assignmentsError ? (
                      <p className="py-8 text-center text-[12px] text-[var(--danger-text)]">{assignmentsError}</p>
                    ) : assignments.length === 0 ? (
                      <p className="py-8 text-center text-[12px] text-[var(--text-muted)]">No timetable assignments for this class yet.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[var(--border-primary)]">
                        <table className="w-full min-w-[520px] text-[11px]">
                          <thead>
                            <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-input)]/60 text-[var(--text-secondary)]">
                              {['Section', 'Period', 'Subject', 'Teacher'].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-2 text-left font-semibold">{heading}</th>)}
                            </tr>
                          </thead>
                          <tbody>
                            {assignments.map((row) => (
                              <tr key={row._id || `${row.section}-${row.period}-${row.subject}`} className="border-b border-[var(--border-primary)]/60 last:border-0">
                                <td className="whitespace-nowrap px-3 py-2 text-[var(--text-primary)]">{row.section}</td>
                                <td className="whitespace-nowrap px-3 py-2 text-[var(--text-primary)]">{row.period}</td>
                                <td className="whitespace-nowrap px-3 py-2 text-[var(--text-primary)]">{row.subject}</td>
                                <td className="whitespace-nowrap px-3 py-2 text-[var(--text-primary)]">{teacherLabel(row.teacher)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {configs.length === 0 ? (
            <EmptyState icon={School} title="No custom classes yet" message="Default classes are available in the admission form. Create a class to manage its sections and timetable." />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {configs.map((config) => (
                <div key={config._id} className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div><h4 className="text-[15px] font-bold text-[var(--text-primary)]">{config.displayName || config.name}</h4><p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Session {config.academicYear || '—'} · Teacher {config.classTeacher || '—'}</p></div>
                    <div className="flex items-center gap-2"><Pill tone={config.isActive ? 'success' : 'neutral'}>{config.isActive ? 'Active' : 'Inactive'}</Pill><button onClick={() => setConfirm({ type: 'class', id: config._id, label: config.name })} className="rounded-lg p-1.5 text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"><Trash2 size={14} /></button></div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {config.sections.map((section) => (
                      <span key={section.name} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-primary)] bg-[var(--bg-input)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)]">
                        <Users size={11} /> {section.name}
                        <button onClick={() => setConfirm({ type: 'section', id: config._id, name: section.name, label: `${section.name} of ${config.name}` })} className="text-[var(--danger-text)]" aria-label={`Remove ${section.name}`}><Trash2 size={11} /></button>
                      </span>
                    ))}
                    {config.sections.length === 0 && <span className="text-[11px] text-[var(--text-muted)]">No sections</span>}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <input value={sectionDraft[config._id] || ''} onChange={(e) => setSectionDraft((prev) => ({ ...prev, [config._id]: e.target.value }))} className={inputClass} placeholder="New section name" />
                    <button onClick={() => addSection(config._id)} disabled={busy} className="shrink-0 rounded-xl bg-[var(--accent-light)] px-3 text-[12px] font-semibold text-[var(--accent)]">Add</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.4fr]">
          <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
            <SectionTitle>Add Syllabus Entry</SectionTitle>
            <div className="space-y-3">
              <Field label="Class"><select value={syllabusClass} onChange={(e) => loadSyllabus(e.target.value)} className={inputClass}><option value="">Select class</option>{classes.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Subject"><input value={newSyllabus.subject} onChange={(e) => setNewSyllabus({ ...newSyllabus, subject: e.target.value })} className={inputClass} placeholder="e.g. Mathematics" /></Field>
              <Field label="Topic Title"><input value={newSyllabus.title} onChange={(e) => setNewSyllabus({ ...newSyllabus, title: e.target.value })} className={inputClass} placeholder="e.g. Algebra basics" /></Field>
              <Field label="Term"><select value={newSyllabus.term} onChange={(e) => setNewSyllabus({ ...newSyllabus, term: e.target.value })} className={inputClass}>{TERMS.map((term) => <option key={term}>{term}</option>)}</select></Field>
              <Field label="Description"><textarea rows="2" value={newSyllabus.description} onChange={(e) => setNewSyllabus({ ...newSyllabus, description: e.target.value })} className={`${inputClass} resize-none`} /></Field>
              <Field label="Material Link"><input value={newSyllabus.materialUrl} onChange={(e) => setNewSyllabus({ ...newSyllabus, materialUrl: e.target.value })} className={inputClass} placeholder="https://..." /></Field>
              <button onClick={addSyllabus} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90"><Plus size={14} /> Add to Syllabus</button>
            </div>
          </div>
          <div className="rounded-[20px] border border-[var(--border-primary)] bg-[var(--bg-card)] p-5">
            <SectionTitle>{syllabusClass ? `${syllabusClass} Syllabus` : 'Select a class'}</SectionTitle>
            <div className="max-h-[520px] space-y-2 overflow-y-auto">
              {!syllabusClass && <p className="py-10 text-center text-[12px] text-[var(--text-muted)]">Choose a class to view its syllabus.</p>}
              {syllabusClass && syllabusEntries.length === 0 && <p className="py-10 text-center text-[12px] text-[var(--text-muted)]">No syllabus entries yet.</p>}
              {syllabusEntries.map((entry) => (
                <div key={entry.entryId} className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)]/60 p-3">
                  <div><div className="flex flex-wrap items-center gap-2"><p className="text-[13px] font-semibold text-[var(--text-primary)]">{entry.title}</p><Pill tone="neutral">{entry.subject}</Pill><Pill tone="brand">{entry.term}</Pill></div><p className="mt-1 text-[11px] text-[var(--text-secondary)]">{entry.description || 'No description'}</p></div>
                  <button onClick={() => setConfirm({ type: 'syllabus', entryId: entry.entryId, label: entry.title })} className="rounded-lg p-1.5 text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        onCancel={() => setConfirm(null)}
        busy={busy}
        confirmLabel="Remove"
        title="Confirm removal"
        message={`Remove ${confirm?.label || 'this item'}? Student records and fee history will not be affected.`}
        onConfirm={async () => {
          const item = confirm;
          setConfirm(null);
          if (item?.type === 'class') await execute(() => axios.delete(`/api/students/classes/${item.id}`, { headers: authHeaders() }), 'Class configuration removed');
          if (item?.type === 'section') await removeSection(item.id, item.name);
          if (item?.type === 'syllabus') await removeSyllabus(item.entryId);
        }}
      />
    </div>
  );
};

export default ClassManager;
