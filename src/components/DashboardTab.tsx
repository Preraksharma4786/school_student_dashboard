import React, { useState } from 'react';
import {
  Users,
  ClipboardCheck,
  TrendingUp,
  AlertCircle,
  Plus,
  Sparkles,
  FileText,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AIFeedbackItem,
  StudentSummary,
  TeacherSettings,
  TestRecord,
} from '../types';
import { FeedbackCard } from './FeedbackCard';

interface DashboardTabProps {
  students: StudentSummary[];
  tests: TestRecord[];
  settings: TeacherSettings;
  onOpenNewTest: () => void;
  onNavigate: (tab: 'students' | 'tests' | 'ai' | 'reports' | 'settings') => void;
  onRefresh: () => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  students,
  tests,
  settings,
  onOpenNewTest,
  onNavigate,
  onRefresh,
}) => {
  const [inlineFeedback, setInlineFeedback] = useState<AIFeedbackItem | null>(null);
  const [aiLoadingId, setAiLoadingId] = useState<number | null>(null);
  const [aiError, setAiError] = useState('');
  const [clearingSample, setClearingSample] = useState(false);

  const activeStudents = students.filter((s) => !s.archived);
  const totalTests = tests.length;
  const avgPct =
    totalTests > 0
      ? Math.round((tests.reduce((acc, t) => acc + t.percentage, 0) / totalTests) * 10) / 10
      : null;

  const lowScoreTests = tests.filter((t) => t.percentage < settings.low_score_threshold);

  const handleQuickTestAi = async (testId: number) => {
    setAiError('');
    setAiLoadingId(testId);
    try {
      const { item } = await api.generateAiFeedback({
        scope_type: 'test',
        test_id: testId,
      });
      setInlineFeedback(item);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate AI feedback.');
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleClearSample = async () => {
    if (
      !window.confirm(
        'Clear all sample students, tests, and papers so you can enter your real Class 10 hostel batch?'
      )
    ) {
      return;
    }
    setClearingSample(true);
    try {
      await api.resetData();
      setInlineFeedback(null);
      onRefresh();
    } finally {
      setClearingSample(false);
    }
  };

  return (
    <div className="space-y-6">
      {settings.sample_seeded && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-amber-950">
            <strong className="font-bold">Sample Class 10 Hostel Data Active:</strong> You are
            viewing 6 sample hostel students and recent Board tests so you can test every feature
            immediately.
          </div>
          <button
            type="button"
            onClick={handleClearSample}
            disabled={clearingSample}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-400 text-xs font-semibold text-amber-950 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {clearingSample ? 'Clearing...' : 'Clear Sample Data for Real Students'}
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Active Class 10 Students</span>
            <Users className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{activeStudents.length}</div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
          >
            Manage roster <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Daily Tests Recorded</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{totalTests}</div>
          <button
            type="button"
            onClick={onOpenNewTest}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            <Plus className="h-3 w-3" /> Log today&apos;s test
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Hostel Batch Average</span>
            <TrendingUp className="h-4 w-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {avgPct !== null ? `${avgPct}%` : '—'}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
          >
            HOD &amp; Director report <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Alerts (&lt; {settings.low_score_threshold}%)</span>
            <AlertCircle className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-red-700">{lowScoreTests.length}</div>
          <p className="mt-2 text-[11px] text-slate-500">
            Tests below {settings.low_score_threshold}% threshold
          </p>
        </div>
      </div>

      {aiError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          {aiError}
        </div>
      )}

      {inlineFeedback && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              On-Demand AI Diagnostic Result
            </h3>
            <button
              type="button"
              onClick={() => setInlineFeedback(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <FeedbackCard item={inlineFeedback} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Daily Tests */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Daily Test Entries</h2>
              <p className="text-xs text-slate-500">
                Click &ldquo;AI Feedback&rdquo; on any record to analyze score + attached paper
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tests')}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              View all tests
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {tests.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No tests logged yet. Click <strong>+ Log Daily Test</strong> to begin.
              </div>
            ) : (
              tests.slice(0, 8).map((t) => {
                const isLow = t.percentage < settings.low_score_threshold;
                return (
                  <div
                    key={t.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {t.student_name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {t.student_roll_no}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-white"
                          style={{ backgroundColor: t.subject_color || '#1d4ed8' }}
                        >
                          {t.subject_name}
                        </span>
                        {t.paper_id && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            <FileText className="h-3 w-3" /> Paper
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600 truncate">
                        {t.test_date} • {t.topic}
                        {t.remarks ? ` — "${t.remarks}"` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div
                          className={`text-xs font-extrabold ${
                            isLow ? 'text-red-700' : 'text-slate-900'
                          }`}
                        >
                          {t.marks_obtained}/{t.max_marks} ({t.percentage}%)
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500">
                          Grade {t.grade}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleQuickTestAi(t.id)}
                        disabled={aiLoadingId === t.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3 text-amber-400" />
                        {aiLoadingId === t.id ? 'Analyzing...' : 'AI Feedback'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Low-Score Attention Panel */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-red-50/60">
            <h2 className="text-sm font-bold text-red-900 flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-red-600" />
              Hostel Attention Queue
            </h2>
            <p className="text-xs text-red-800/80">
              Scores below {settings.low_score_threshold}% needing evening remediation
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {lowScoreTests.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                All logged tests are at or above {settings.low_score_threshold}%.
              </div>
            ) : (
              lowScoreTests.slice(0, 6).map((t) => (
                <div key={t.id} className="px-4 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {t.student_name} ({t.student_roll_no})
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {t.subject_name} • {t.topic}
                    </div>
                    <div className="text-[11px] font-bold text-red-700 mt-0.5">
                      {t.marks_obtained}/{t.max_marks} ({t.percentage}%) — {t.test_date}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickTestAi(t.id)}
                    disabled={aiLoadingId === t.id}
                    className="shrink-0 px-2.5 py-1 rounded-md border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                  >
                    {aiLoadingId === t.id ? '...' : 'Diagnose'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
