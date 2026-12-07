import React, { useState } from 'react';
import {
  UserPlus,
  Edit3,
  Archive,
  RotateCcw,
  Sparkles,
  BookOpen,
  Plus,
  Search,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type { AIFeedbackItem, StudentSummary, Subject } from '../types';
import { FeedbackCard } from './FeedbackCard';

interface StudentsTabProps {
  students: StudentSummary[];
  subjects: Subject[];
  lowScoreThreshold: number;
  onRefresh: () => void;
  onLogTestForStudent: (studentId: number) => void;
}

export const StudentsTab: React.FC<StudentsTabProps> = ({
  students,
  subjects,
  lowScoreThreshold,
  onRefresh,
  onLogTestForStudent,
}) => {
  const [viewMode, setViewMode] = useState<'students' | 'subjects'>('students');
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(students[0]?.id || null);

  // Student form modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentSummary | null>(null);
  const [stName, setStName] = useState('');
  const [stRoll, setStRoll] = useState('');
  const [stTarget, setStTarget] = useState(90);
  const [stNotes, setStNotes] = useState('');
  const [stError, setStError] = useState('');

  // Subject form modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subColor, setSubColor] = useState('#1d4ed8');
  const [subMax, setSubMax] = useState(25);
  const [subError, setSubError] = useState('');

  // Student AI Feedback
  const [aiResult, setAiResult] = useState<AIFeedbackItem | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const filteredStudents = students.filter((s) => {
    if (!showArchived && s.archived) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.roll_no.toLowerCase().includes(q);
  });

  const selectedStudent =
    students.find((s) => s.id === selectedId) || filteredStudents[0] || null;

  const openAddStudent = () => {
    setEditingStudent(null);
    setStName('');
    setStRoll('');
    setStTarget(90);
    setStNotes('');
    setStError('');
    setStudentModalOpen(true);
  };

  const openEditStudent = (st: StudentSummary) => {
    setEditingStudent(st);
    setStName(st.name);
    setStRoll(st.roll_no);
    setStTarget(st.target_score);
    setStNotes(st.notes);
    setStError('');
    setStudentModalOpen(true);
  };

  const saveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStError('');
    try {
      if (editingStudent) {
        await api.updateStudent(editingStudent.id, {
          name: stName,
          roll_no: stRoll,
          target_score: stTarget,
          notes: stNotes,
        });
      } else {
        const res = await api.createStudent({
          name: stName,
          roll_no: stRoll,
          target_score: stTarget,
          notes: stNotes,
        });
        setSelectedId(res.student.id);
      }
      setStudentModalOpen(false);
      onRefresh();
    } catch (err) {
      setStError(err instanceof Error ? err.message : 'Failed to save student.');
    }
  };

  const toggleArchive = async (st: StudentSummary) => {
    await api.updateStudent(st.id, { archived: !st.archived });
    onRefresh();
  };

  const handleDeleteStudent = async (st: StudentSummary) => {
    if (!window.confirm(`Permanently delete ${st.name} and all their test records?`)) return;
    await api.deleteStudent(st.id);
    if (selectedId === st.id) setSelectedId(null);
    onRefresh();
  };

  const handleStudentAi = async (studentId: number) => {
    setAiError('');
    setAiLoading(true);
    try {
      const { item } = await api.generateAiFeedback({
        scope_type: 'student',
        student_id: studentId,
      });
      setAiResult(item);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate student AI review.');
    } finally {
      setAiLoading(false);
    }
  };

  const openAddSubject = () => {
    setEditingSubject(null);
    setSubName('');
    setSubCode('');
    setSubColor('#1d4ed8');
    setSubMax(25);
    setSubError('');
    setSubjectModalOpen(true);
  };

  const openEditSubject = (sub: Subject) => {
    setEditingSubject(sub);
    setSubName(sub.name);
    setSubCode(sub.code);
    setSubColor(sub.color);
    setSubMax(sub.max_default_marks);
    setSubError('');
    setSubjectModalOpen(true);
  };

  const saveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubError('');
    try {
      if (editingSubject) {
        await api.updateSubject(editingSubject.id, {
          name: subName,
          code: subCode,
          color: subColor,
          max_default_marks: subMax,
        });
      } else {
        await api.createSubject({
          name: subName,
          code: subCode,
          color: subColor,
          max_default_marks: subMax,
        });
      }
      setSubjectModalOpen(false);
      onRefresh();
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Failed to save subject.');
    }
  };

  const toggleSubjectActive = async (sub: Subject) => {
    await api.updateSubject(sub.id, { active: !sub.active });
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-white p-1 border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode('students')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              viewMode === 'students' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Class 10 Students ({students.filter((s) => !s.archived).length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('subjects')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              viewMode === 'subjects' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Class 10 Subjects ({subjects.length})
          </button>
        </div>

        {viewMode === 'students' ? (
          <button
            type="button"
            onClick={openAddStudent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <UserPlus className="h-4 w-4" /> Add Student
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddSubject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Subject
          </button>
        )}
      </div>

      {viewMode === 'students' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Student List */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
            <div className="p-3.5 border-b border-slate-200 space-y-2.5">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by student name or Roll/ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                />
                Show archived students
              </label>
            </div>

            <div className="divide-y divide-slate-100 max-h-[580px] overflow-y-auto">
              {filteredStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No students match your search.
                </div>
              ) : (
                filteredStudents.map((st) => {
                  const active = selectedStudent?.id === st.id;
                  const lowAvg =
                    st.average_percentage !== null && st.average_percentage < lowScoreThreshold;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(st.id);
                        setAiResult(null);
                      }}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active ? 'bg-blue-50 border-l-4 border-l-blue-700' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {st.name}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">{st.roll_no}</span>
                          {st.archived === 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold">
                              Archived
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {st.test_count} tests • Target {st.target_score}%
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div
                            className={`text-xs font-extrabold ${
                              lowAvg ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {st.average_percentage !== null ? `${st.average_percentage}%` : '—'}
                          </div>
                          <div className="text-[10px] text-slate-500">Avg</div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Student Detailed Summary */}
          <div className="lg:col-span-7 space-y-4">
            {!selectedStudent ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Select a student to view overall &amp; subject-wise Board standing.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {selectedStudent.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-mono font-semibold text-slate-700">
                        {selectedStudent.roll_no}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Class 10 Board Target: <strong>{selectedStudent.target_score}%</strong>
                      {selectedStudent.notes ? ` • ${selectedStudent.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLogTestForStudent(selectedStudent.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Log Test
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStudentAi(selectedStudent.id)}
                      disabled={aiLoading}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      {aiLoading ? 'Analyzing...' : 'AI Student Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditStudent(selectedStudent)}
                      className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title="Edit student"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleArchive(selectedStudent)}
                      className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title={selectedStudent.archived ? 'Restore student' : 'Archive student'}
                    >
                      {selectedStudent.archived ? (
                        <RotateCcw className="h-4 w-4" />
                      ) : (
                        <Archive className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteStudent(selectedStudent)}
                      className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                      title="Delete student permanently"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Overall Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50 border-b border-slate-200">
                  <div className="p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">Latest Score</div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {selectedStudent.latest_percentage !== null
                        ? `${selectedStudent.latest_percentage}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">Overall Avg</div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {selectedStudent.average_percentage !== null
                        ? `${selectedStudent.average_percentage}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">Highest</div>
                    <div className="text-base font-extrabold text-emerald-700 mt-0.5">
                      {selectedStudent.highest_percentage !== null
                        ? `${selectedStudent.highest_percentage}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">Lowest</div>
                    <div className="text-base font-extrabold text-red-700 mt-0.5">
                      {selectedStudent.lowest_percentage !== null
                        ? `${selectedStudent.lowest_percentage}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500">Total Tests</div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {selectedStudent.test_count}
                    </div>
                  </div>
                </div>

                {/* Subject-wise breakdown */}
                <div className="p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
                    Subject-Wise Standing
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Subject</th>
                          <th className="py-2 px-2 font-semibold text-center">Tests</th>
                          <th className="py-2 px-2 font-semibold text-right">Latest</th>
                          <th className="py-2 px-2 font-semibold text-right">Average</th>
                          <th className="py-2 px-2 font-semibold text-right">High</th>
                          <th className="py-2 pl-2 font-semibold text-right">Low</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedStudent.subject_breakdown.map((sb) => (
                          <tr key={sb.subject_id} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-semibold text-slate-900">
                              <span
                                className="inline-block w-2 h-2 rounded-full mr-2"
                                style={{ backgroundColor: sb.subject_color }}
                              />
                              {sb.subject_name}
                            </td>
                            <td className="py-2.5 px-2 text-center text-slate-600">
                              {sb.test_count}
                            </td>
                            <td className="py-2.5 px-2 text-right font-semibold">
                              {sb.latest_percentage !== null ? (
                                <span>
                                  {sb.latest_percentage}%{' '}
                                  <span className="text-[10px] text-slate-500">
                                    ({sb.latest_marks})
                                  </span>
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-bold ${
                                sb.average_percentage !== null &&
                                sb.average_percentage < lowScoreThreshold
                                  ? 'text-red-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {sb.average_percentage !== null ? `${sb.average_percentage}%` : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right text-emerald-700 font-semibold">
                              {sb.highest_percentage !== null ? `${sb.highest_percentage}%` : '—'}
                            </td>
                            <td className="py-2.5 pl-2 text-right text-red-700 font-semibold">
                              {sb.lowest_percentage !== null ? `${sb.lowest_percentage}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {aiError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
                {aiError}
              </div>
            )}

            {aiResult && <FeedbackCard item={aiResult} />}
          </div>
        </div>
      ) : (
        /* Subjects Manager */
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">Class 10 Board Subjects</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {subjects.map((sub) => (
              <div
                key={sub.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-4 w-4 rounded-md shrink-0"
                    style={{ backgroundColor: sub.color }}
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {sub.name}{' '}
                      {sub.code && (
                        <span className="text-xs font-mono text-slate-500">({sub.code})</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      Default max marks: {sub.max_default_marks} •{' '}
                      {sub.active ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditSubject(sub)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSubjectActive(sub)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {sub.active ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Student Add/Edit Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={saveStudent}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              {editingStudent ? 'Edit Class 10 Student' : 'Add Class 10 Student'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={stName}
                onChange={(e) => setStName(e.target.value)}
                placeholder="e.g., Aarav Sharma"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Roll / ID</label>
                <input
                  type="text"
                  required
                  value={stRoll}
                  onChange={(e) => setStRoll(e.target.value)}
                  placeholder="e.g., H10-07"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Board Target %
                </label>
                <input
                  type="number"
                  min={33}
                  max={100}
                  value={stTarget}
                  onChange={(e) => setStTarget(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hostel Study Notes / Focus
              </label>
              <textarea
                rows={3}
                value={stNotes}
                onChange={(e) => setStNotes(e.target.value)}
                placeholder="Strengths, weak areas, hostel study notes..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            {stError && <p className="text-xs font-medium text-red-700">{stError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Save Student
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subject Add/Edit Modal */}
      {subjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={saveSubject}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              {editingSubject ? 'Edit Subject' : 'Add Class 10 Subject'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name</label>
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g., Sanskrit / Computer Applications"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Code</label>
                <input
                  type="text"
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  placeholder="IT-402"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Default Max</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={subMax}
                  onChange={(e) => setSubMax(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Color</label>
                <input
                  type="color"
                  value={subColor}
                  onChange={(e) => setSubColor(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                />
              </div>
            </div>
            {subError && <p className="text-xs font-medium text-red-700">{subError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubjectModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Save Subject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
