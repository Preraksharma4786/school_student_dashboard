import type { StructuredAIFeedback } from '../types.js';
import type { FeedbackContext } from './promptBuilder.js';

function extractKeywordsFromPapers(ctx: FeedbackContext): string[] {
  const rawText = ctx.papers
    .map((p) => `${p.topic}\n${p.question_text}\n${p.extracted_text}`)
    .join('\n')
    .toLowerCase();

  const keywords: [RegExp, string][] = [
    [/case[- ]?study|case[- ]?based|source[- ]?based/, 'Case-study / source-based comprehension questions'],
    [/assertion|reason/, 'Assertion-Reasoning MCQs (Section A)'],
    [/word problem|train|tap|boat|upstream|downstream|age|consecutive/, 'Translating word problems into equations'],
    [/prove|proof|identity|identit/, 'Step-by-step trigonometric/algebraic proof structure'],
    [/discriminant|roots|factori/, 'Discriminant conditions & root-nature reasoning'],
    [/parallel|series|resistor|ohm|resistivity|kwh|circuit/, 'Circuit simplification, Ohm’s law & SI unit conversions'],
    [/map|locate|label|timeline|session/, 'History map marking & chronological sequencing'],
    [/diagram|symbol|graph|v-i/, 'Neat labelled diagrams and V-I graph interpretation'],
    [/balancing|redox|equation|valency/, 'Balancing chemical equations with state symbols'],
    [/grammar|tense|letter|analytical|samas|padbandh|matra/, 'Grammar accuracy and structured writing formats'],
  ];

  const found: string[] = [];
  for (const [regex, label] of keywords) {
    if (regex.test(rawText)) {
      found.push(label);
    }
  }
  return found;
}

export function generateOfflineDiagnostic(ctx: FeedbackContext): StructuredAIFeedback {
  const tests = ctx.relatedTests;
  const targetTest = ctx.targetTest;
  const count = tests.length;
  const avgPct =
    count > 0
      ? Math.round((tests.reduce((acc, t) => acc + t.percentage, 0) / count) * 10) / 10
      : 0;
  const latestPct = targetTest?.percentage ?? (count > 0 ? tests[0].percentage : 0);
  const prevPct = count > 1 ? tests[1].percentage : null;
  const delta = prevPct !== null ? Math.round((latestPct - prevPct) * 10) / 10 : null;
  const targetGoal = ctx.student?.target_score ?? 85;
  const paperSignals = extractKeywordsFromPapers(ctx);

  const subjectName =
    ctx.subject?.name ||
    targetTest?.subject_name ||
    (tests[0]?.subject_name ?? 'Class 10 Subjects');

  const remarksList = tests
    .map((t) => t.remarks?.trim())
    .filter((r): r is string => Boolean(r))
    .slice(0, 4);

  let statusWord = 'Steady Progress';
  if (latestPct < ctx.lowScoreThreshold || avgPct < ctx.lowScoreThreshold) {
    statusWord = 'Priority Remediation Needed';
  } else if (latestPct < targetGoal - 8 || (delta !== null && delta <= -8)) {
    statusWord = 'Targeted Improvement Needed';
  } else if (latestPct >= targetGoal) {
    statusWord = 'Board-Ready Trajectory';
  }

  const subjectLabel =
    ctx.scope_type === 'student' && ctx.student
      ? `${ctx.student.name} (${ctx.student.roll_no})`
      : ctx.scope_type === 'test' && targetTest
        ? `${ctx.student?.name || targetTest.student_name || 'Student'} — ${subjectName} (${targetTest.topic})`
        : ctx.scope_type === 'subject'
          ? `${subjectName} Batch Review`
          : 'Class 10 Hostel Batch Summary';

  const trendText =
    delta === null
      ? `Single-point snapshot at ${latestPct}%.`
      : delta >= 3
        ? `Upward trend of +${delta}% compared to the previous test (${prevPct}%).`
        : delta <= -3
          ? `Score dropped by ${Math.abs(delta)}% from the previous test (${prevPct}%), flagging immediate topic review.`
          : `Consistent performance (${delta >= 0 ? '+' : ''}${delta}% change from previous ${prevPct}%).`;

  const weakAreas: string[] = [];
  if (latestPct < ctx.lowScoreThreshold) {
    weakAreas.push(
      `Core scoring below ${ctx.lowScoreThreshold}% threshold (${latestPct}%), indicating foundational gaps in ${targetTest?.topic || subjectName}.`
    );
  }
  if (remarksList.length > 0) {
    weakAreas.push(...remarksList.map((r) => `Observed in evaluation: ${r}`));
  }
  if (paperSignals.length > 0) {
    weakAreas.push(`Paper demands mastery of: ${paperSignals.slice(0, 2).join('; ')}.`);
  }
  if (weakAreas.length === 0) {
    weakAreas.push(
      `Closing the final ${Math.max(2, Math.round(targetGoal - avgPct))}% gap to consistently hit the ${targetGoal}% Class 10 Board target.`
    );
  }

  const paperGaps =
    paperSignals.length > 0
      ? paperSignals.slice(0, 4)
      : [
          'Section A (1-mark MCQs & Assertion-Reason) accuracy check needed to prevent careless mark leaks.',
          'Long-answer / 4–5 mark questions require step-wise formula statement and final unit/conclusion line.',
        ];

  const conceptualGaps: string[] = [];
  if (ctx.papers.length > 0) {
    conceptualGaps.push(
      `Test paper "${ctx.papers[0].title}" tests multi-step application; review missed sub-parts in ${ctx.papers[0].topic}.`
    );
  }
  if (latestPct < 75) {
    conceptualGaps.push(
      `Revisit NCERT solved examples and back-exercise Core Questions for ${targetTest?.topic || subjectName} before attempting higher-difficulty sheets.`
    );
  } else {
    conceptualGaps.push(
      `Focus on edge cases (sign errors, unit conversions, and justification lines) where 0.5–1 mark deductions typically happen in Board evaluation.`
    );
  }
  if (remarksList.length > 0 && latestPct < targetGoal) {
    conceptualGaps.push(`Address recurring note: "${remarksList[0]}".`);
  }

  const lowestTest = count > 0 ? tests.reduce((a, b) => (a.percentage < b.percentage ? a : b)) : null;
  const highestTest = count > 0 ? tests.reduce((a, b) => (a.percentage > b.percentage ? a : b)) : null;

  return {
    headline: `${statusWord} — ${subjectLabel}`,
    performance_snapshot: `${count > 0 ? `Across ${count} evaluated test(s), average is ${avgPct}% (Latest: ${latestPct}%` : `Latest score: ${latestPct}%`}${highestTest && lowestTest ? `, Range: ${lowestTest.percentage}%–${highestTest.percentage}%` : ''}). ${trendText} ${ctx.student ? `Target for Class 10 Boards is ${ctx.student.target_score}%.` : ''}`,
    likely_weak_areas: weakAreas.slice(0, 5),
    question_type_or_paper_gaps: paperGaps,
    conceptual_gaps: conceptualGaps.slice(0, 4),
    board_readiness_steps: [
      {
        category: 'NCERT & Exemplar Drill',
        action: `Re-solve all NCERT in-text examples and 5 NCERT Exemplar problems on ${targetTest?.topic || subjectName} without looking at solutions.`,
      },
      {
        category: 'Board Answer Presentation',
        action:
          'Write Given / Formula / Substitution / Final Answer with boxed units for numericals, or 3–5 numbered bullet points with underlined keywords for theory.',
      },
      {
        category: 'Time Management & Section Order',
        action:
          'Use a 2-pass rule in 45-minute hostel tests: finish Section A & B in 15 minutes, allocate 25 minutes to long/case-based questions, and reserve 5 minutes for sign/unit checking.',
      },
      {
        category: 'Hostel Peer & Mentor Check',
        action:
          'Submit corrected solutions of every wrong/unattempted question from this test paper during evening supervised study hours before tomorrow’s test.',
      },
    ],
    revision_schedule: `Day 1 (Tonight, 40 min): Error-log & re-attempt missed questions from ${targetTest?.topic || 'recent test'}. Day 2 (35 min): Timed 10-question NCERT + PYQ sprint on weak sub-topics. Day 3 (30 min): Mixed case-study & assertion-reasoning drill, followed by a 15-mark mini re-test with the hostel mentor.`,
    strengths_and_encouragement:
      latestPct >= 80
        ? `Strong foundation demonstrated (${latestPct}%). Refining step-wise Board presentation and eliminating minor 0.5-mark slips will reliably push scores into the 90+ A1 bracket.`
        : `Constructive recovery is very achievable in the hostel routine—fixing the top 1–2 recurring error patterns from this paper can add +12% to +18% within two test cycles.`,
  };
}
