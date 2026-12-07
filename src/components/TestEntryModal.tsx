import React, { useEffect, useState } from 'react';
import { X, Upload, FileText, Users, User } from 'lucide-react';
import { api } from '../api/client';
import type { StudentSummary, Subject, TestPaper, TestRecord } from '../types';

interface TestEntryModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  students: StudentSummary[];
  subjects: Subject[];
  papers: TestPaper[];
  editingTest?: TestRecord | null;
  defaultStudentId?: number;
}

function calcPctAndGrade(marks: string, maxMarks: number) {
  const m = Number(marks);
  if (!Number.isFinite(m) || marks.trim() === '' || maxMarks <= 0 || m < 0 || m > maxMarks) {
    return null;
  }
  const pct = Math.round((m / maxMarks) * 1000) / 10;
  let grade = 'E';
  if (pct >= 91) grade = 'A1';
  else if (pct >= 81) grade = 'A2';
  else if (pct >= 71) grade = 'B1';
  else if (pct >= 61) grade = 'B2';
  else if (pct >= 51) grade = 'C1';
  else if (pct >= 41) grade = 'C2';
  else if (pct >= 33) grade = 'D';
  return { pct, grade };
}

export const TestEntryModal: React.FC<TestEntryModalProps> = ({
  open,
  onClose,
  onSaved,
  students,
  subjects,
  papers,
  editingTest,
  defaultStudentId,
}) => {
  const activeStudents = students.filter((s) => !s.archived);
  const activeSubjects = subjects.filter((s) => s.active);

  const [mode, setMode] = useState<'batch' | 'single'>('batch');
  const [subjectId, setSubjectId] = useState<number>(activeSubjects[0]?.id || 0);
  const [testDate, setTestDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [topic, setTopic] = useState<string>('');
  const [maxMarks, setMaxMarks] = useState<number>(25);

  // Single mode state
  const [singleStudentId, setSingleStudentId] = useState<number>(
    defaultStudentId || activeStudents[0]?.id || 0
  );
  const [singleMarks, setSingleMarks] = useState<string>('');
  const [singleRemarks, setSingleRemarks] = useState<string>('');

  // Batch mode state: map studentId -> { marks, remarks }
  const [batchEntries, setBatchEntries] = useState<
    Record<number, { marks: string; remarks: string }>
  >({});

  // Test paper attachment state
  const [paperMode, setPaperMode] = useState<'none' | 'existing' | 'new'>('none');
  const [existingPaperId, setExistingPaperId] = useState<string>('');
  const [newPaperTitle, setNewPaperTitle] = useState<string>('');
  const [newPaperQuestions, setNewPaperQuestions] = useState<string>('');
  const [newPaperFile, setNewPaperFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');

    if (editingTest) {
      setMode('single');
      setSubjectId(editingTest.subject_id);
      setTestDate(editingTest.test_date);
      setTopic(editingTest.topic);
      setMaxMarks(editingTest.max_marks);
      setSingleStudentId(editingTest.student_id);
      setSingleMarks(String(editingTest.marks_obtained));
      setSingleRemarks(editingTest.remarks || '');
      if (editingTest.paper_id) {
        setPaperMode('existing');
        setExistingPaperId(String(editingTest.paper_id));
      } else {
        setPaperMode('none');
        setExistingPaperId('');
      }
      return;
    }

    const firstSubj = activeSubjects[0];
    setMode(defaultStudentId ? 'single' : 'batch');
    setSubjectId(firstSubj?.id || 0);
    setMaxMarks(firstSubj?.max_default_marks || 25);
    setTestDate(new Date().toISOString().slice(0, 10));
    setTopic('');
    setSingleStudentId(defaultStudentId || activeStudents[0]?.id || 0);
    setSingleMarks('');
    setSingleRemarks('');
    setBatchEntries({});
    setPaperMode('none');
    setExistingPaperId('');
    setNewPaperTitle('');
    setNewPaperQuestions('');
    setNewPaperFile(null);
  }, [open, editingTest, defaultStudentId]);

  if (!open) return null;

  const handleSubjectChange = (newId: number) => {
    setSubjectId(newId);
    const subj = subjects.find((s) => s.id === newId);
    if (subj && !editingTest) {
      setMaxMarks(subj.max_default_marks);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!subjectId) {
      setError('Please select a subject.');
      return;
    }
    if (!topic.trim()) {
      setError('Please enter the topic or chapter name.');
      return;
    }
    if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
      setError('Maximum marks must be greater than 0.');
      return;
    }

    setSaving(true);
    try {
      let resolvedPaperId: number | null = null;
      if (paperMode === 'existing' && existingPaperId) {
        resolvedPaperId = Number(existingPaperId);
      } else if (paperMode === 'new') {
        if (!newPaperFile && !newPaperQuestions.trim() && !newPaperTitle.trim()) {
          throw new Error('Attach a PDF/image file or paste question text for the new paper.');
        }
        const fd = new FormData();
        fd.append('title', newPaperTitle.trim() || `${topic.trim()} (${testDate})`);
        fd.append('subject_id', String(subjectId));
        fd.append('test_date', testDate);
        fd.append('topic', topic.trim());
        fd.append('max_marks', String(maxMarks));
        fd.append('question_text', newPaperQuestions.trim());
        if (newPaperFile) {
          fd.append('file', newPaperFile);
        }
        const { paper } = await api.uploadPaper(fd);
        resolvedPaperId = paper.id;
      }

      if (editingTest) {
        const m = Number(singleMarks);
        if (!Number.isFinite(m) || m < 0 || m > maxMarks) {
          throw new Error(`Marks must be between 0 and ${maxMarks}.`);
        }
        await api.updateTest(editingTest.id, {
          subject_id: subjectId,
          paper_id: resolvedPaperId,
          test_date: testDate,
          topic: topic.trim(),
          marks_obtained: m,
          max_marks: maxMarks,
          remarks: singleRemarks.trim(),
        });
      } else if (mode === 'single') {
        if (!singleStudentId) {
          throw new Error('Please select a student.');
        }
        const m = Number(singleMarks);
        if (singleMarks.trim() === '' || !Number.isFinite(m) || m < 0 || m > maxMarks) {
          throw new Error(`Marks must be between 0 and ${maxMarks}.`);
        }
        await api.createTests({
          student_id: singleStudentId,
          subject_id: subjectId,
          paper_id: resolvedPaperId,
          test_date: testDate,
          topic: topic.trim(),
          marks_obtained: m,
          max_marks: maxMarks,
          remarks: singleRemarks.trim(),
        });
      } else {
        const filled = activeStudents
          .map((st) => {
            const row = batchEntries[st.id];
            if (!row || row.marks.trim() === '') return null;
            const m = Number(row.marks);
            if (!Number.isFinite(m) || m < 0 || m > maxMarks) {
              throw new Error(`Invalid marks for ${st.name}: must be between 0 and ${maxMarks}.`);
            }
            return {
              student_id: st.id,
              marks_obtained: m,
              remarks: row.remarks?.trim() || '',
            };
          })
          .filter((x): x is { student_id: number; marks_obtained: number; remarks: string } =>
            Boolean(x)
          );

        if (filled.length === 0) {
          throw new Error('Enter marks for at least one student (leave absent students blank).');
        }

        await api.createTests({
          subject_id: subjectId,
          paper_id: resolvedPaperId,
          test_date: testDate,
          topic: topic.trim(),
          max_marks: maxMarks,
          entries: filled,
        });
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save test.');
    } finally {
      setSaving(false);
    }
  };

  const singleCalc = calcPctAndGrade(singleMarks, maxMarks);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {editingTest ? 'Edit Test Record' : 'Log Daily Class 10 Test'}
            </h2>
            <p className="text-xs text-slate-300">
              {editingTest
                ? `Updating score for ${editingTest.student_name}`
                : 'Rapid entry for a batch test or individual student with optional test paper'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {!editingTest && (
            <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setMode('batch')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'batch'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Batch Entry (All Students)
              </button>
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Single Student
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => handleSubjectChange(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {activeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Test Date</label>
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Topic / Chapter Name
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Triangles (Ch. 6)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {mode === 'single' ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Student</label>
                  <select
                    value={singleStudentId}
                    disabled={Boolean(editingTest)}
                    onChange={(e) => setSingleStudentId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white disabled:bg-slate-100"
                  >
                    {activeStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.roll_no} — {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Marks Obtained (out of {maxMarks})
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={maxMarks}
                    value={singleMarks}
                    onChange={(e) => setSingleMarks(e.target.value)}
                    placeholder="e.g., 19.5"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white font-semibold"
                  />
                </div>

                <div className="pb-1">
                  {singleCalc ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold">
                      <span className="text-slate-900">{singleCalc.pct}%</span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                        Grade {singleCalc.grade}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">Auto-calculates % &amp; grade</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Evaluation Remarks / Error Notes (optional, helps AI feedback)
                </label>
                <input
                  type="text"
                  value={singleRemarks}
                  onChange={(e) => setSingleRemarks(e.target.value)}
                  placeholder="e.g., Missed units in Q11; strong MCQ accuracy"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Enter Marks for Hostel Students (leave absent students blank)
                </span>
                <span className="text-[11px] text-slate-600">
                  {activeStudents.length} active students
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {activeStudents.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">
                    No active students yet. Add students in the Students tab first.
                  </p>
                ) : (
                  activeStudents.map((st) => {
                    const row = batchEntries[st.id] || { marks: '', remarks: '' };
                    const calc = calcPctAndGrade(row.marks, maxMarks);
                    return (
                      <div
                        key={st.id}
                        className="px-4 py-2.5 grid grid-cols-12 gap-2.5 items-center bg-white hover:bg-slate-50"
                      >
                        <div className="col-span-12 sm:col-span-4">
                          <div className="text-xs font-bold text-slate-900">{st.name}</div>
                          <div className="text-[11px] text-slate-500">{st.roll_no}</div>
                        </div>
                        <div className="col-span-5 sm:col-span-2">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max={maxMarks}
                            placeholder={`/ ${maxMarks}`}
                            value={row.marks}
                            onChange={(e) =>
                              setBatchEntries((prev) => ({
                                ...prev,
                                [st.id]: { ...row, marks: e.target.value },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-semibold"
                          />
                        </div>
                        <div className="col-span-7 sm:col-span-2 text-xs">
                          {calc ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold ${
                                calc.pct < 60
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {calc.pct}% ({calc.grade})
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </div>
                        <div className="col-span-12 sm:col-span-4">
                          <input
                            type="text"
                            placeholder="Short remark (optional)"
                            value={row.remarks}
                            onChange={(e) =>
                              setBatchEntries((prev) => ({
                                ...prev,
                                [st.id]: { ...row, remarks: e.target.value },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Test Paper Attachment */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-700" />
                <span className="text-xs font-bold text-slate-900">
                  Attach Test Paper (for question-aware AI feedback)
                </span>
              </div>
              <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200 text-xs">
                {(['none', 'existing', 'new'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaperMode(m)}
                    className={`px-2.5 py-1 rounded-md font-medium capitalize cursor-pointer ${
                      paperMode === m
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m === 'none' ? 'No Paper' : m === 'existing' ? 'Use Saved Paper' : 'Upload / Paste New'}
                  </button>
                ))}
              </div>
            </div>

            {paperMode === 'existing' && (
              <select
                value={existingPaperId}
                onChange={(e) => setExistingPaperId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="">-- Select an uploaded test paper --</option>
                {papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.test_date} • {p.title} ({p.max_marks}m)
                  </option>
                ))}
              </select>
            )}

            {paperMode === 'new' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newPaperTitle}
                    onChange={(e) => setNewPaperTitle(e.target.value)}
                    placeholder="Paper title (optional — defaults to topic)"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-blue-400 bg-white text-xs text-slate-700 cursor-pointer hover:bg-blue-50">
                    <Upload className="h-3.5 w-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">
                      {newPaperFile ? newPaperFile.name : 'Upload PDF, Image, or TXT'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                      className="hidden"
                      onChange={(e) => setNewPaperFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={newPaperQuestions}
                  onChange={(e) => setNewPaperQuestions(e.target.value)}
                  placeholder="Paste question text, sections, or key questions here (optional if PDF/image uploaded)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-mono"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : editingTest ? 'Update Test Record' : 'Save Test Marks'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
