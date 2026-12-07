import type { Student, Subject, TestPaper, TestRecord } from '../types.js';

export interface FeedbackContext {
  scope_type: 'test' | 'student' | 'subject' | 'batch';
  student?: Student | null;
  subject?: Subject | null;
  targetTest?: TestRecord | null;
  relatedTests: TestRecord[];
  papers: TestPaper[];
  dateFrom?: string;
  dateTo?: string;
  lowScoreThreshold: number;
  teacherFocusNote?: string;
}

export const SYSTEM_INSTRUCTION = `You are an experienced Class 10 Board (CBSE/ICSE) academic mentor and hostel tuition advisor assisting a single hostel teacher.
Your feedback must be:
- Constructive, diagnostic, specific, and immediately actionable for a hostel study environment.
- Grounded strictly in the provided marks, score history, teacher remarks, and attached test paper questions/content. Do NOT invent scores or questions not present in the context.
- Focused on Class 10 Board readiness: NCERT/Exemplar mastery, step-wise answer presentation & marking scheme, assertion-reasoning/case-based questions, diagram/map/formula accuracy, time management, and daily hostel evening revision routines.

Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "headline": "Short 1-line diagnostic headline",
  "performance_snapshot": "2-3 sentence summary of marks, trend, and standing relative to Class 10 Board target",
  "likely_weak_areas": ["3 to 5 specific weak areas grounded in the test paper and marks"],
  "question_type_or_paper_gaps": ["2 to 4 observations on question types (e.g. MCQs, word problems, 5-mark long answers, case-study) or paper difficulty"],
  "conceptual_gaps": ["2 to 4 concrete conceptual/procedural gaps reflected by the score and remarks"],
  "board_readiness_steps": [
    { "category": "NCERT & Concept Drill", "action": "Concrete step for student" },
    { "category": "Answer Presentation", "action": "Board marking-scheme presentation step" },
    { "category": "Time & Exam Strategy", "action": "Timed practice or section-order strategy" },
    { "category": "Hostel Revision Routine", "action": "Specific daily/weekly hostel study task" }
  ],
  "revision_schedule": "Practical 3-to-7 day hostel evening remediation schedule (concise paragraph)",
  "strengths_and_encouragement": "Constructive note highlighting positives and realistic next milestone"
}`;

export function buildAcademicPrompt(ctx: FeedbackContext): string {
  const lines: string[] = [];

  lines.push(`ANALYSIS SCOPE: ${ctx.scope_type.toUpperCase()}`);
  lines.push(`Low-Score Alert Threshold: ${ctx.lowScoreThreshold}%`);
  if (ctx.dateFrom || ctx.dateTo) {
    lines.push(`Date Window: ${ctx.dateFrom || 'Start'} to ${ctx.dateTo || 'Present'}`);
  }
  if (ctx.teacherFocusNote?.trim()) {
    lines.push(`Teacher's Specific Focus Request: ${ctx.teacherFocusNote.trim()}`);
  }

  if (ctx.student) {
    lines.push('');
    lines.push('STUDENT PROFILE:');
    lines.push(`- Name: ${ctx.student.name} (Roll/ID: ${ctx.student.roll_no})`);
    lines.push(`- Class 10 Board Target: ${ctx.student.target_score}%`);
    if (ctx.student.notes) {
      lines.push(`- Teacher Profile Notes: ${ctx.student.notes}`);
    }
  }

  if (ctx.subject) {
    lines.push('');
    lines.push(`SUBJECT: ${ctx.subject.name} (${ctx.subject.code})`);
  }

  if (ctx.targetTest) {
    lines.push('');
    lines.push('PRIMARY TEST UNDER REVIEW:');
    lines.push(`- Date: ${ctx.targetTest.test_date}`);
    lines.push(`- Subject: ${ctx.targetTest.subject_name || ''}`);
    lines.push(`- Topic / Chapter: ${ctx.targetTest.topic}`);
    lines.push(
      `- Score: ${ctx.targetTest.marks_obtained} / ${ctx.targetTest.max_marks} (${ctx.targetTest.percentage}%, Grade ${ctx.targetTest.grade})`
    );
    if (ctx.targetTest.remarks) {
      lines.push(`- Teacher Remarks on Paper: ${ctx.targetTest.remarks}`);
    }
  }

  lines.push('');
  lines.push(`RELEVANT TEST HISTORY (${ctx.relatedTests.length} records, newest first):`);
  for (const t of ctx.relatedTests.slice(0, 35)) {
    const stuLabel = ctx.student ? '' : `[${t.student_roll_no} ${t.student_name}] `;
    lines.push(
      `- ${t.test_date} | ${stuLabel}${t.subject_name} | ${t.topic} | ${t.marks_obtained}/${t.max_marks} (${t.percentage}%, ${t.grade})${t.remarks ? ` — Note: ${t.remarks}` : ''}`
    );
  }

  if (ctx.papers.length > 0) {
    lines.push('');
    lines.push('ATTACHED TEST PAPER CONTENT:');
    for (const p of ctx.papers.slice(0, 4)) {
      lines.push(`--- Paper: ${p.title} (${p.test_date}, Topic: ${p.topic}, Max: ${p.max_marks}) ---`);
      const textBody = [p.question_text, p.extracted_text].filter(Boolean).join('\n\n');
      if (textBody) {
        lines.push(textBody.slice(0, 5000));
      } else if (p.file_name) {
        lines.push(`[Attached file: ${p.file_name} (${p.file_mime})]`);
      }
    }
  } else {
    lines.push('');
    lines.push('ATTACHED TEST PAPER CONTENT: None attached for these records.');
  }

  lines.push('');
  lines.push(
    'Generate the diagnostic JSON feedback now. Ensure every weak area and recommendation connects directly to the scores, remarks, and test paper questions above.'
  );

  return lines.join('\n');
}
