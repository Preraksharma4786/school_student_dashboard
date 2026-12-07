import React, { useEffect, useState } from 'react';
import {
  Printer,
  Download,
  Copy,
  Check,
  Sparkles,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { api } from '../api/client';
import type { AIFeedbackItem, HodReportData, StudentSummary } from '../types';
import { FeedbackCard } from './FeedbackCard';

interface ReportsTabProps {
  students: StudentSummary[];
}

export const ReportsTab: React.FC<ReportsTabProps> = ({ students }) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [report, setReport] = useState<HodReportData | null>(null);
  const [institutionName, setInstitutionName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [loading, setLoading] = useState(false);

  const [aiSummary, setAiSummary] = useState<AIFeedbackItem | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await api.getReportSummary({
        studentId: selectedStudentId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      setReport(res.report);
      setInstitutionName(res.institution_name);
      setTeacherName(res.teacher_name);
      if (res.report.recent_ai_feedback.length > 0 && !aiSummary) {
        setAiSummary(res.report.recent_ai_feedback[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [selectedStudentId, dateFrom, dateTo]);

  const handleGenerateAiSummary = async () => {
    setAiError('');
    setAiLoading(true);
    try {
      const res = await api.generateAiFeedback({
        scope_type: selectedStudentId ? 'student' : 'batch',
        student_id: selectedStudentId ? Number(selectedStudentId) : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        teacher_focus_note:
          'Prepare an executive improvement summary and actionable hostel remediation plan for the HOD and Director.',
      });
      setAiSummary(res.item);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate AI executive summary.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopySummary = async () => {
    if (!report) return;
    const scopeLabel = report.selected_student
      ? `${report.selected_student.name} (${report.selected_student.roll_no})`
      : 'Overall Class 10 Hostel Batch';

    const lines: string[] = [
      `${institutionName.toUpperCase()} — HOD & DIRECTOR ACADEMIC REPORT`,
      `Scope: ${scopeLabel}`,
      `Period: ${report.date_from || 'All Dates'} to ${report.date_to || 'Present'}`,
      `Prepared By: ${teacherName}`,
      '',
      `KEY METRICS:`,
      `- Students Covered: ${report.kpis.total_students}`,
      `- Tests Evaluated: ${report.kpis.total_tests}`,
      `- Overall Average: ${report.kpis.overall_average_percentage ?? 'N/A'}%`,
      `- Low-Score Alerts (<${report.low_score_threshold}%): ${report.kpis.low_score_count}`,
      `- Students Needing Intervention: ${report.kpis.students_needing_intervention}`,
      '',
      `SUBJECT-WISE STANDING:`,
      ...report.subject_standing.map(
        (s) =>
          `- ${s.subject_name}: Avg ${s.average_percentage}% (${s.test_count} tests, High ${s.highest_percentage}%, Low ${s.lowest_percentage}%)`
      ),
      '',
      `STUDENT STANDING:`,
      ...report.student_standing.map(
        (st) =>
          `- ${st.roll_no} ${st.name}: Avg ${st.average_percentage ?? '—'}% | Latest ${st.latest_percentage ?? '—'}% | Target ${st.target_score}% | Status: ${st.risk_status}`
      ),
    ];

    if (report.low_score_alerts.length > 0) {
      lines.push('');
      lines.push(`LOW-SCORE ALERTS (<${report.low_score_threshold}%):`);
      for (const a of report.low_score_alerts.slice(0, 8)) {
        lines.push(
          `- ${a.test_date} | ${a.student_name} (${a.subject_name} — ${a.topic}): ${a.marks_obtained}/${a.max_marks} (${a.percentage}%)`
        );
      }
    }

    if (aiSummary) {
      lines.push('');
      lines.push(`AI IMPROVEMENT SUMMARY & REMEDIATION PLAN:`);
      lines.push(`Headline: ${aiSummary.feedback.headline}`);
      lines.push(`Snapshot: ${aiSummary.feedback.performance_snapshot}`);
      for (const step of aiSummary.feedback.board_readiness_steps) {
        lines.push(`- ${step.category}: ${step.action}`);
      }
      lines.push(`Schedule: ${aiSummary.feedback.revision_schedule}`);
    }

    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const csvUrl = (() => {
    const p = new URLSearchParams();
    if (selectedStudentId) p.set('studentId', selectedStudentId);
    if (dateFrom) p.set('dateFrom', dateFrom);
    if (dateTo) p.set('dateTo', dateTo);
    const qs = p.toString();
    return `/api/reports/export.csv${qs ? `?${qs}` : ''}`;
  })();

  return (
    <div className="space-y-5">
      {/* Controls Bar (hidden when printing) */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              HOD &amp; Director Academic Report Generator
            </h2>
            <p className="text-xs text-slate-500">
              Filter by student or date range, attach AI remediation summary, and print/export
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateAiSummary}
              disabled={aiLoading || !report || report.kpis.total_tests === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {aiLoading ? 'Summarizing...' : 'Generate AI Executive Summary'}
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              disabled={!report}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Copied Summary' : 'Copy Summary'}
            </button>

            <a
              href={csvUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Report Scope (Batch or Individual Student)
            </label>
            <select
              value={selectedStudentId}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                setAiSummary(null);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">Overall Hostel Class 10 Batch</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.roll_no} — {st.name}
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
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            />
          </div>
        </div>

        {aiError && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 text-xs text-red-700 font-medium">
            {aiError}
          </div>
        )}
      </div>

      {/* Printable Report Sheet */}
      {loading || !report ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Compiling academic report...
        </div>
      ) : (
        <div className="print-container bg-white rounded-xl border border-slate-200 shadow-2xs p-6 space-y-6">
          {/* Formal Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-blue-800 text-xs font-bold uppercase tracking-wider">
                <Building2 className="h-4 w-4" />
                {institutionName}
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 mt-1">
                Class 10 Board Academic Progress &amp; Remediation Report
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Scope:{' '}
                <strong>
                  {report.selected_student
                    ? `${report.selected_student.name} (${report.selected_student.roll_no}) — Target ${report.selected_student.target_score}%`
                    : 'Overall Hostel Class 10 Batch'}
                </strong>{' '}
                • Period:{' '}
                <strong>
                  {report.date_from || 'Start'} to {report.date_to || 'Present'}
                </strong>
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <div>
                Submitted To: <strong className="text-slate-900">HOD &amp; Director</strong>
              </div>
              <div>
                Prepared By: <strong className="text-slate-900">{teacherName}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                Generated: {new Date(report.generated_at).toLocaleString()}
              </div>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Students</div>
              <div className="text-lg font-extrabold text-slate-900">{report.kpis.total_students}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Tests Evaluated</div>
              <div className="text-lg font-extrabold text-slate-900">{report.kpis.total_tests}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Overall Average</div>
              <div className="text-lg font-extrabold text-blue-800">
                {report.kpis.overall_average_percentage !== null
                  ? `${report.kpis.overall_average_percentage}%`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold text-slate-500">
                Low Scores (&lt;{report.low_score_threshold}%)
              </div>
              <div className="text-lg font-extrabold text-red-700">
                {report.kpis.low_score_count}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Need Intervention</div>
              <div className="text-lg font-extrabold text-amber-700">
                {report.kpis.students_needing_intervention}
              </div>
            </div>
          </div>

          {/* Score Trend SVG Chart */}
          {report.date_trends.length > 1 && (
            <div className="rounded-xl border border-slate-200 p-4 page-break-inside-avoid">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Daily Test Score Trend (%)
                </h3>
                <span className="text-[11px] text-slate-500">
                  Dashed line: {report.low_score_threshold}% threshold
                </span>
              </div>
              <TrendChart
                points={report.date_trends}
                threshold={report.low_score_threshold}
              />
            </div>
          )}

          {/* Subject Standing */}
          <div className="page-break-inside-avoid">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Subject-Wise Standing
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Subject</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Tests</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Average %</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Highest %</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Lowest %</th>
                    <th className="py-2.5 px-3 font-semibold text-center">
                      Below {report.low_score_threshold}%
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.subject_standing.map((sub) => (
                    <tr key={sub.subject_id}>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {sub.subject_name}{' '}
                        <span className="text-[10px] font-mono text-slate-500">
                          {sub.subject_code}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">{sub.test_count}</td>
                      <td className="py-2.5 px-3 text-right font-bold">
                        {sub.average_percentage}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">
                        {sub.highest_percentage}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-red-700 font-semibold">
                        {sub.lowest_percentage}%
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {sub.below_threshold_count > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                            {sub.below_threshold_count}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Student Standing Table */}
          <div className="page-break-inside-avoid">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Student-Wise Performance &amp; Remediation Status
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Roll / Name</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Tests</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Target</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Avg %</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Latest %</th>
                    <th className="py-2.5 px-3 font-semibold text-right">High / Low</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.student_standing.map((st) => (
                    <tr key={st.student_id}>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[11px] text-slate-500 mr-1.5">
                          {st.roll_no}
                        </span>
                        <span className="font-bold text-slate-900">{st.name}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">{st.test_count}</td>
                      <td className="py-2.5 px-3 text-right">{st.target_score}%</td>
                      <td className="py-2.5 px-3 text-right font-bold">
                        {st.average_percentage !== null ? `${st.average_percentage}%` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {st.latest_percentage !== null ? (
                          <span>
                            <strong>{st.latest_percentage}%</strong>
                            {st.trend_delta !== null && (
                              <span
                                className={`ml-1 text-[10px] font-bold ${
                                  st.trend_delta >= 0 ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                ({st.trend_delta >= 0 ? '+' : ''}
                                {st.trend_delta}%)
                              </span>
                            )}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {st.highest_percentage !== null
                          ? `${st.highest_percentage}% / ${st.lowest_percentage}%`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            st.risk_status === 'Needs Intervention'
                              ? 'bg-red-100 text-red-800'
                              : st.risk_status === 'Watch'
                                ? 'bg-amber-100 text-amber-800'
                                : st.risk_status === 'On Track'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {st.risk_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Low-Score Alerts */}
          {report.low_score_alerts.length > 0 && (
            <div className="page-break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-red-800 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                Low-Score Alerts (&lt;{report.low_score_threshold}%)
              </h3>
              <div className="border border-red-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-red-50 border-b border-red-200 text-red-900">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Date</th>
                      <th className="py-2 px-3 font-semibold">Student</th>
                      <th className="py-2 px-3 font-semibold">Subject &amp; Topic</th>
                      <th className="py-2 px-3 font-semibold text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-red-100">
                    {report.low_score_alerts.map((a) => (
                      <tr key={a.test_id}>
                        <td className="py-2 px-3 font-mono">{a.test_date}</td>
                        <td className="py-2 px-3 font-bold">
                          {a.student_name} ({a.student_roll_no})
                        </td>
                        <td className="py-2 px-3">
                          {a.subject_name} — {a.topic}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-red-700">
                          {a.marks_obtained}/{a.max_marks} ({a.percentage}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AI Improvement Summary & Remediation Plan */}
          {aiSummary && (
            <div className="space-y-2 page-break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                AI Improvement Summary &amp; Actionable Remediation Plan
              </h3>
              <FeedbackCard item={aiSummary} compact />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const TrendChart: React.FC<{
  points: { date: string; average_percentage: number; test_count: number }[];
  threshold: number;
}> = ({ points, threshold }) => {
  const width = 760;
  const height = 160;
  const padX = 42;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? padX + innerW / 2
        : padX + (i / (points.length - 1)) * innerW;
    const y = padY + ((100 - p.average_percentage) / 100) * innerH;
    return { ...p, x, y };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const threshY = padY + ((100 - threshold) / 100) * innerH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible">
      {/* Grid lines */}
      {[100, 75, 50, 25].map((val) => {
        const y = padY + ((100 - val) / 100) * innerH;
        return (
          <g key={val}>
            <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#e2e8f0" strokeWidth="1" />
            <text x={padX - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b">
              {val}%
            </text>
          </g>
        );
      })}

      {/* Threshold line */}
      <line
        x1={padX}
        y1={threshY}
        x2={width - padX}
        y2={threshY}
        stroke="#dc2626"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />

      {/* Trend Line */}
      <polyline
        fill="none"
        stroke="#1d4ed8"
        strokeWidth="2.5"
        strokeLinejoin="round"
        points={polyline}
      />

      {/* Points & Labels */}
      {coords.map((c, idx) => (
        <g key={idx}>
          <circle cx={c.x} cy={c.y} r="4.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="1.5" />
          <text
            x={c.x}
            y={c.y - 9}
            textAnchor="middle"
            fontSize="10"
            fontWeight="bold"
            fill="#0f172a"
          >
            {c.average_percentage}%
          </text>
          <text
            x={c.x}
            y={height - 2}
            textAnchor="middle"
            fontSize="9.5"
            fill="#475569"
          >
            {c.date.slice(5)}
          </text>
        </g>
      ))}
    </svg>
  );
};
