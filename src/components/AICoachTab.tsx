import React, { useEffect, useState } from 'react';
import { Sparkles, FileText, History, Settings2 } from 'lucide-react';
import { api } from '../api/client';
import type {
  AIFeedbackItem,
  StudentSummary,
  Subject,
  TeacherSettings,
  TestRecord,
} from '../types';
import { FeedbackCard } from './FeedbackCard';

interface AICoachTabProps {
  students: StudentSummary[];
  subjects: Subject[];
  tests: TestRecord[];
  settings: TeacherSettings;
  onGoSettings: () => void;
}

export const AICoachTab: React.FC<AICoachTabProps> = ({
  students,
  subjects,
  tests,
  settings,
  onGoSettings,
}) => {
  const [scopeType, setScopeType] = useState<'test' | 'student' | 'subject' | 'batch'>('test');
  const [testId, setTestId] = useState<string>(String(tests[0]?.id || ''));
  const [studentId, setStudentId] = useState<string>(String(students[0]?.id || ''));
  const [subjectId, setSubjectId] = useState<string>(String(subjects[0]?.id || ''));
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [focusNote, setFocusNote] = useState('');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [activeFeedback, setActiveFeedback] = useState<AIFeedbackItem | null>(null);
  const [history, setHistory] = useState<AIFeedbackItem[]>([]);

  const loadHistory = async () => {
    try {
      const res = await api.getAiHistory();
      setHistory(res.items);
      if (!activeFeedback && res.items.length > 0) {
        setActiveFeedback(res.items[0]);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    if (!testId && tests.length > 0) setTestId(String(tests[0].id));
    if (!studentId && students.length > 0) setStudentId(String(students[0].id));
    if (!subjectId && subjects.length > 0) setSubjectId(String(subjects[0].id));
  }, [tests, students, subjects]);

  const selectedTestObj = tests.find((t) => String(t.id) === testId);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const res = await api.generateAiFeedback({
        scope_type: scopeType,
        test_id: scopeType === 'test' && testId ? Number(testId) : undefined,
        student_id: scopeType === 'student' && studentId ? Number(studentId) : undefined,
        subject_id:
          (scopeType === 'subject' || scopeType === 'student') && subjectId && scopeType === 'subject'
            ? Number(subjectId)
            : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        teacher_focus_note: focusNote.trim() || undefined,
      });
      setActiveFeedback(res.item);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate feedback.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Engine Banner */}
      <div className="bg-white rounded-xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="text-xs text-slate-700">
          <span className="font-bold text-slate-900">Active AI Engine:</span>{' '}
          {settings.ai_provider === 'offline_heuristic' ? (
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
              Built-in Class 10 Diagnostic Engine (Works Offline)
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
              {settings.ai_provider} — {settings.ai_model}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onGoSettings}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
        >
          <Settings2 className="h-3.5 w-3.5" /> Configure Gemini / LLM API Key
        </button>
      </div>

      {/* Generator Card */}
      <form
        onSubmit={handleGenerate}
        className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              On-Demand Class 10 Board AI Diagnostic
            </h2>
            <p className="text-xs text-slate-500">
              Analyze a single test (with attached paper), a student&apos;s trajectory, a subject,
              or the full hostel batch
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs">
            {(
              [
                ['test', 'Single Test'],
                ['student', 'Student'],
                ['subject', 'Subject / Topic'],
                ['batch', 'Overall Batch'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setScopeType(val)}
                className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                  scopeType === val
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {scopeType === 'test' && (
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Logged Test Record
              </label>
              <select
                value={testId}
                onChange={(e) => setTestId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.test_date} | {t.student_name} ({t.student_roll_no}) | {t.subject_name} —{' '}
                    {t.topic} | {t.marks_obtained}/{t.max_marks} ({t.percentage}%)
                    {t.paper_id ? ' [Paper Attached]' : ''}
                  </option>
                ))}
              </select>
              {selectedTestObj && (
                <div className="mt-1.5 text-[11px] text-slate-600 flex items-center gap-2">
                  {selectedTestObj.paper_id ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <FileText className="h-3.5 w-3.5" /> Test paper attached:{' '}
                      {selectedTestObj.paper_title}
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      No test paper attached to this record (AI will analyze marks &amp; remarks).
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {scopeType === 'student' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Student
              </label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.roll_no} — {st.name} (Avg: {st.average_percentage ?? '—'}%)
                  </option>
                ))}
              </select>
            </div>
          )}

          {scopeType === 'subject' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {subjects.map((sb) => (
                  <option key={sb.id} value={sb.id}>
                    {sb.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scopeType !== 'test' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  From Date (optional)
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  To Date (optional)
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </>
          )}

          <div className={scopeType === 'test' ? '' : 'md:col-span-3'}>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Teacher Focus Prompt (optional)
            </label>
            <input
              type="text"
              value={focusNote}
              onChange={(e) => setFocusNote(e.target.value)}
              placeholder="e.g., Check why Section D marks dropped; suggest hostel evening plan"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            {generating ? 'Generating Board Feedback...' : 'Generate AI Academic Feedback'}
          </button>
        </div>
      </form>

      {/* Active Result */}
      {activeFeedback && <FeedbackCard item={activeFeedback} />}

      {/* Recent Feedback History */}
      {history.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <History className="h-4 w-4 text-slate-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Saved AI Feedback History
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveFeedback(item)}
                className={`w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer ${
                  activeFeedback?.id === item.id ? 'bg-blue-50/70' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{item.summary}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.scope_type.toUpperCase()} • {item.provider_used} •{' '}
                    {new Date(item.created_at).toLocaleString()}
                  </div>
                </div>
                <span className="text-xs font-semibold text-blue-700 shrink-0">View</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
