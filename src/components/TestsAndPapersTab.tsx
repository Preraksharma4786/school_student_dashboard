import React, { useEffect, useState } from 'react';
import {
  Search,
  Filter,
  FileText,
  Edit3,
  Trash2,
  Sparkles,
  Upload,
  ExternalLink,
  X,
  Plus,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AIFeedbackItem,
  StudentSummary,
  Subject,
  TestPaper,
  TestRecord,
} from '../types';
import { FeedbackCard } from './FeedbackCard';

interface TestsAndPapersTabProps {
  students: StudentSummary[];
  subjects: Subject[];
  papers: TestPaper[];
  lowScoreThreshold: number;
  onEditTest: (test: TestRecord) => void;
  onOpenNewTest: () => void;
  onRefresh: () => void;
}

export const TestsAndPapersTab: React.FC<TestsAndPapersTabProps> = ({
  students,
  subjects,
  papers,
  lowScoreThreshold,
  onEditTest,
  onOpenNewTest,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'history' | 'papers'>('history');

  // Filter state
  const [filterStudentId, setFilterStudentId] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [tests, setTests] = useState<TestRecord[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);

  // Paper preview & upload modal
  const [previewPaper, setPreviewPaper] = useState<TestPaper | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pSubjectId, setPSubjectId] = useState<string>(String(subjects[0]?.id || ''));
  const [pDate, setPDate] = useState(new Date().toISOString().slice(0, 10));
  const [pTopic, setPTopic] = useState('');
  const [pMaxMarks, setPMaxMarks] = useState(25);
  const [pQuestions, setPQuestions] = useState('');
  const [pFile, setPFile] = useState<File | null>(null);
  const [pSaving, setPSaving] = useState(false);
  const [pError, setPError] = useState('');

  // Inline AI feedback
  const [aiFeedback, setAiFeedback] = useState<AIFeedbackItem | null>(null);
  const [aiLoadingId, setAiLoadingId] = useState<number | null>(null);
  const [aiError, setAiError] = useState('');

  const loadFiltered = async () => {
    setLoadingTests(true);
    try {
      const res = await api.getTests({
        studentId: filterStudentId || undefined,
        subjectId: filterSubjectId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        search: search || undefined,
      });
      setTests(res.tests);
    } finally {
      setLoadingTests(false);
    }
  };

  useEffect(() => {
    loadFiltered();
  }, [filterStudentId, filterSubjectId, dateFrom, dateTo, papers.length]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadFiltered();
  };

  const clearFilters = () => {
    setFilterStudentId('');
    setFilterSubjectId('');
    setDateFrom('');
    setDateTo('');
    setSearch('');
  };

  const handleDeleteTest = async (id: number) => {
    if (!window.confirm('Delete this test record?')) return;
    await api.deleteTest(id);
    await loadFiltered();
    onRefresh();
  };

  const handleTriggerAi = async (testId: number) => {
    setAiError('');
    setAiLoadingId(testId);
    try {
      const { item } = await api.generateAiFeedback({
        scope_type: 'test',
        test_id: testId,
      });
      setAiFeedback(item);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to run AI analysis.');
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleUploadPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setPError('');
    setPSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', pTitle.trim());
      if (pSubjectId) fd.append('subject_id', pSubjectId);
      fd.append('test_date', pDate);
      fd.append('topic', pTopic.trim() || 'Class 10 Daily Test');
      fd.append('max_marks', String(pMaxMarks));
      fd.append('question_text', pQuestions.trim());
      if (pFile) fd.append('file', pFile);

      await api.uploadPaper(fd);
      setUploadModalOpen(false);
      setPTitle('');
      setPTopic('');
      setPQuestions('');
      setPFile(null);
      onRefresh();
    } catch (err) {
      setPError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setPSaving(false);
    }
  };

  const handleDeletePaper = async (paperId: number) => {
    if (!window.confirm('Delete this test paper? Linked test records will remain intact.')) return;
    await api.deletePaper(paperId);
    if (previewPaper?.id === paperId) setPreviewPaper(null);
    onRefresh();
  };

  const openPaperFromTest = (paperId: number) => {
    const found = papers.find((p) => p.id === paperId);
    if (found) setPreviewPaper(found);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-white p-1 border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              subTab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Test History ({tests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('papers')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              subTab === 'papers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Uploaded Test Papers ({papers.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" /> Upload Test Paper
          </button>
          <button
            type="button"
            onClick={onOpenNewTest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Log Daily Test
          </button>
        </div>
      </div>

      {aiError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          {aiError}
        </div>
      )}

      {aiFeedback && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-600">
              AI Diagnostic Feedback
            </span>
            <button
              type="button"
              onClick={() => setAiFeedback(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>
          <FeedbackCard item={aiFeedback} />
        </div>
      )}

      {subTab === 'history' ? (
        <div className="space-y-4">
          {/* Filters */}
          <form
            onSubmit={handleSearchSubmit}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Student</label>
              <select
                value={filterStudentId}
                onChange={(e) => setFilterStudentId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="">All Students</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.roll_no} — {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Subject</label>
              <select
                value={filterSubjectId}
                onChange={(e) => setFilterSubjectId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="">All Subjects</option>
                {subjects.map((sb) => (
                  <option key={sb.id} value={sb.id}>
                    {sb.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Topic / Remarks
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search topic..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5" /> Apply
              </button>
              <button
                type="button"
                onClick={clearFilters}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-3 font-semibold">Student</th>
                    <th className="py-3 px-3 font-semibold">Subject &amp; Topic</th>
                    <th className="py-3 px-3 font-semibold text-right">Score</th>
                    <th className="py-3 px-3 font-semibold text-center">Grade</th>
                    <th className="py-3 px-3 font-semibold">Paper</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingTests ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        Loading test records...
                      </td>
                    </tr>
                  ) : tests.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        No test records match your current filters.
                      </td>
                    </tr>
                  ) : (
                    tests.map((t) => {
                      const isLow = t.percentage < lowScoreThreshold;
                      return (
                        <tr key={t.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                            {t.test_date}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{t.student_name}</div>
                            <div className="text-[11px] text-slate-500">{t.student_roll_no}</div>
                          </td>
                          <td className="py-3 px-3 max-w-xs">
                            <span
                              className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold text-white mb-0.5"
                              style={{ backgroundColor: t.subject_color || '#1d4ed8' }}
                            >
                              {t.subject_name}
                            </span>
                            <div className="font-medium text-slate-900">{t.topic}</div>
                            {t.remarks && (
                              <div className="text-[11px] text-slate-500 truncate">{t.remarks}</div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div
                              className={`font-extrabold ${
                                isLow ? 'text-red-700' : 'text-slate-900'
                              }`}
                            >
                              {t.marks_obtained} / {t.max_marks}
                            </div>
                            <div
                              className={`text-[11px] font-semibold ${
                                isLow ? 'text-red-600' : 'text-slate-500'
                              }`}
                            >
                              {t.percentage}%
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                isLow
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {t.grade}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {t.paper_id ? (
                              <button
                                type="button"
                                onClick={() => openPaperFromTest(t.paper_id!)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-semibold cursor-pointer"
                              >
                                <FileText className="h-3 w-3" /> View Paper
                              </button>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleTriggerAi(t.id)}
                                disabled={aiLoadingId === t.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                <Sparkles className="h-3 w-3 text-amber-400" />
                                {aiLoadingId === t.id ? '...' : 'AI'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditTest(t)}
                                className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                                title="Edit test"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTest(t.id)}
                                className="p-1.5 rounded-md border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                                title="Delete test"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Test Paper Library */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {papers.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              No test papers uploaded yet. Upload PDFs, photos, or pasted question text to enrich AI
              feedback.
            </div>
          ) : (
            papers.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {p.subject_name || 'General'} • {p.test_date} • {p.topic} • Max{' '}
                        {p.max_marks}m
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePaper(p.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete paper"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {(p.question_text || p.extracted_text) && (
                    <pre className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto">
                      {(p.question_text || p.extracted_text).slice(0, 600)}
                      {(p.question_text || p.extracted_text).length > 600 ? '...' : ''}
                    </pre>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500 truncate">
                    {p.file_name ? `File: ${p.file_name}` : 'Text-only question paper'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewPaper(p)}
                      className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 font-semibold text-slate-800 cursor-pointer"
                    >
                      Inspect
                    </button>
                    {p.file_path && (
                      <a
                        href={`/api/papers/${p.id}/file`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 font-semibold text-blue-800"
                      >
                        Open File <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Paper Preview Modal */}
      {previewPaper && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">{previewPaper.title}</h3>
                <p className="text-xs text-slate-300">
                  {previewPaper.test_date} • {previewPaper.topic} • Max {previewPaper.max_marks}m
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPaper(null)}
                className="p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {previewPaper.file_path && previewPaper.file_mime.startsWith('image/') && (
                <img
                  src={`/api/papers/${previewPaper.id}/file`}
                  alt={previewPaper.title}
                  className="max-h-96 mx-auto rounded-lg border border-slate-200"
                />
              )}
              {previewPaper.file_path && !previewPaper.file_mime.startsWith('image/') && (
                <a
                  href={`/api/papers/${previewPaper.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold"
                >
                  Open Uploaded File ({previewPaper.file_name}) <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {(previewPaper.question_text || previewPaper.extracted_text) && (
                <div>
                  <div className="text-xs font-bold text-slate-700 mb-1.5">
                    Question Text / Extracted PDF Content
                  </div>
                  <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono whitespace-pre-wrap text-slate-800">
                    {previewPaper.question_text || previewPaper.extracted_text}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload Standalone Test Paper Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadPaper}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Upload / Paste Test Paper</h3>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Paper Title</label>
              <input
                type="text"
                value={pTitle}
                onChange={(e) => setPTitle(e.target.value)}
                placeholder="e.g., Weekly Test — Carbon & Its Compounds"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={pSubjectId}
                  onChange={(e) => setPSubjectId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={pDate}
                  onChange={(e) => setPDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
                <input
                  type="number"
                  min={1}
                  value={pMaxMarks}
                  onChange={(e) => setPMaxMarks(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Topic / Chapter
              </label>
              <input
                type="text"
                value={pTopic}
                onChange={(e) => setPTopic(e.target.value)}
                placeholder="e.g., Carbon and its Compounds"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                File Attachment (PDF, PNG/JPG Photo, or TXT)
              </label>
              <label className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-blue-400 bg-blue-50/40 text-xs text-slate-700 cursor-pointer hover:bg-blue-50">
                <Upload className="h-4 w-4 text-blue-700 shrink-0" />
                <span className="truncate">
                  {pFile ? pFile.name : 'Choose PDF, image photo of question paper, or TXT'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                  className="hidden"
                  onChange={(e) => setPFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pasted Question Text / Notes
              </label>
              <textarea
                rows={4}
                value={pQuestions}
                onChange={(e) => setPQuestions(e.target.value)}
                placeholder="Paste questions, mark distribution, or syllabus scope..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
              />
            </div>

            {pError && <p className="text-xs font-medium text-red-700">{pError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pSaving}
                className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                {pSaving ? 'Uploading...' : 'Save Test Paper'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
