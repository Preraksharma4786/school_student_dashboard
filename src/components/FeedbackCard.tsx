import React, { useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  CalendarClock,
  Copy,
  Check,
  Target,
} from 'lucide-react';
import type { AIFeedbackItem } from '../types';

interface FeedbackCardProps {
  item: AIFeedbackItem;
  compact?: boolean;
}

export const FeedbackCard: React.FC<FeedbackCardProps> = ({ item, compact = false }) => {
  const [copied, setCopied] = useState(false);
  const fb = item.feedback;

  const handleCopy = async () => {
    const text = [
      `CLASS 10 BOARD DIAGNOSTIC FEEDBACK`,
      `Headline: ${fb.headline}`,
      `Summary: ${fb.performance_snapshot}`,
      '',
      `Likely Weak Areas:`,
      ...fb.likely_weak_areas.map((w) => `- ${w}`),
      '',
      `Question Types / Test Paper Gaps:`,
      ...fb.question_type_or_paper_gaps.map((g) => `- ${g}`),
      '',
      `Conceptual Gaps:`,
      ...fb.conceptual_gaps.map((c) => `- ${c}`),
      '',
      `Actionable Class 10 Board Steps:`,
      ...fb.board_readiness_steps.map((s) => `- [${s.category}] ${s.action}`),
      '',
      `Hostel Revision Schedule:`,
      fb.revision_schedule,
      '',
      `Strengths & Guidance:`,
      fb.strengths_and_encouragement,
    ].join('\n');

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden page-break-inside-avoid">
      <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
          <div>
            <h3 className="text-sm font-bold leading-snug">{fb.headline}</h3>
            <p className="text-[11px] text-slate-300">
              Scope: <span className="uppercase font-semibold">{item.scope_type}</span>
              {item.student_name ? ` • ${item.student_name}` : ''}
              {item.subject_name ? ` • ${item.subject_name}` : ''}
              {' • '}
              Engine:{' '}
              {item.provider_used === 'offline_heuristic'
                ? 'Built-in Diagnostic Engine'
                : `${item.provider_used} (${item.model_used})`}
              {' • '}
              {new Date(item.created_at).toLocaleString()}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 border border-slate-700 cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className={`p-5 space-y-4 ${compact ? 'text-xs' : 'text-sm'}`}>
        <div className="rounded-lg bg-blue-50/70 border border-blue-200 p-3.5 text-slate-800 leading-relaxed">
          <span className="font-semibold text-blue-900">Performance Snapshot: </span>
          {fb.performance_snapshot}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-2 text-xs uppercase tracking-wide">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Likely Weak Areas
            </div>
            <ul className="space-y-1.5 text-slate-800 text-xs list-disc pl-4">
              {fb.likely_weak_areas.map((itemText, idx) => (
                <li key={idx}>{itemText}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 mb-2 text-xs uppercase tracking-wide">
              <BookOpen className="h-3.5 w-3.5 text-blue-700" />
              Paper &amp; Conceptual Gaps
            </div>
            <ul className="space-y-1.5 text-slate-700 text-xs list-disc pl-4">
              {fb.question_type_or_paper_gaps.map((g, idx) => (
                <li key={`q-${idx}`}>{g}</li>
              ))}
              {fb.conceptual_gaps.map((c, idx) => (
                <li key={`c-${idx}`}>{c}</li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 font-bold text-slate-900 mb-2 text-xs uppercase tracking-wide">
            <Target className="h-3.5 w-3.5 text-emerald-700" />
            Concrete Steps for Class 10 Board Readiness
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {fb.board_readiness_steps.map((step, idx) => (
              <div key={idx} className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1">
                  {step.category}
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">{step.action}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-indigo-900 mb-1 text-xs uppercase tracking-wide">
              <CalendarClock className="h-3.5 w-3.5 text-indigo-700" />
              Hostel Revision Schedule
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">{fb.revision_schedule}</p>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900 mb-1 text-xs uppercase tracking-wide">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              Strengths &amp; Teacher Guidance
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">
              {fb.strengths_and_encouragement}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
