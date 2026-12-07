import { queryAll, queryOne } from '../db.js';
import type {
  Student,
  StudentSummary,
  Subject,
  SubjectStanding,
  TestRecord,
} from '../types.js';

export async function getStudentSummaries(includeArchived = false): Promise<StudentSummary[]> {
  const students = await queryAll<Student>(
    `SELECT * FROM students ${includeArchived ? '' : 'WHERE archived = 0'} ORDER BY roll_no ASC, name ASC`
  );
  const subjects = await queryAll<Subject>('SELECT * FROM subjects ORDER BY sort_order ASC, name ASC');
  const allTests = await queryAll<TestRecord>(
    `SELECT t.*, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color
     FROM tests t
     JOIN subjects s ON s.id = t.subject_id
     ORDER BY t.test_date DESC, t.id DESC`
  );

  const testsByStudent = new Map<number, TestRecord[]>();
  for (const t of allTests) {
    const arr = testsByStudent.get(t.student_id) ?? [];
    arr.push(t);
    testsByStudent.set(t.student_id, arr);
  }

  return students.map((student) => {
    const stTests = testsByStudent.get(student.id) ?? [];
    const testCount = stTests.length;
    const avgPct =
      testCount > 0
        ? Math.round((stTests.reduce((acc, r) => acc + r.percentage, 0) / testCount) * 10) / 10
        : null;
    const latest = testCount > 0 ? stTests[0] : null;
    const highest = testCount > 0 ? Math.max(...stTests.map((r) => r.percentage)) : null;
    const lowest = testCount > 0 ? Math.min(...stTests.map((r) => r.percentage)) : null;

    const subjectBreakdown: SubjectStanding[] = subjects.map((subj) => {
      const subTests = stTests.filter((r) => r.subject_id === subj.id);
      const cnt = subTests.length;
      const latestSub = cnt > 0 ? subTests[0] : null;
      return {
        subject_id: subj.id,
        subject_name: subj.name,
        subject_code: subj.code,
        subject_color: subj.color,
        test_count: cnt,
        latest_percentage: latestSub ? latestSub.percentage : null,
        latest_marks: latestSub ? `${latestSub.marks_obtained}/${latestSub.max_marks}` : null,
        latest_date: latestSub ? latestSub.test_date : null,
        average_percentage:
          cnt > 0
            ? Math.round((subTests.reduce((a, b) => a + b.percentage, 0) / cnt) * 10) / 10
            : null,
        highest_percentage: cnt > 0 ? Math.max(...subTests.map((r) => r.percentage)) : null,
        lowest_percentage: cnt > 0 ? Math.min(...subTests.map((r) => r.percentage)) : null,
      };
    });

    return {
      ...student,
      test_count: testCount,
      average_percentage: avgPct,
      latest_percentage: latest ? latest.percentage : null,
      latest_test_date: latest ? latest.test_date : null,
      highest_percentage: highest,
      lowest_percentage: lowest,
      subject_breakdown: subjectBreakdown,
    };
  });
}

export interface TestFilter {
  studentId?: number;
  subjectId?: number;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export async function getFilteredTests(filter: TestFilter = {}): Promise<TestRecord[]> {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filter.studentId) {
    clauses.push('t.student_id = ?');
    params.push(filter.studentId);
  }
  if (filter.subjectId) {
    clauses.push('t.subject_id = ?');
    params.push(filter.subjectId);
  }
  if (filter.dateFrom) {
    clauses.push('t.test_date >= ?');
    params.push(filter.dateFrom);
  }
  if (filter.dateTo) {
    clauses.push('t.test_date <= ?');
    params.push(filter.dateTo);
  }
  if (filter.search && filter.search.trim()) {
    clauses.push('(LOWER(t.topic) LIKE ? OR LOWER(st.name) LIKE ? OR LOWER(t.remarks) LIKE ?)');
    const q = `%${filter.search.trim().toLowerCase()}%`;
    params.push(q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return queryAll<TestRecord>(
    `SELECT t.*,
            st.name AS student_name,
            st.roll_no AS student_roll_no,
            sb.name AS subject_name,
            sb.code AS subject_code,
            sb.color AS subject_color,
            tp.title AS paper_title,
            tp.file_name AS paper_file_name,
            tp.file_mime AS paper_file_mime,
            tp.question_text AS paper_question_text,
            tp.extracted_text AS paper_extracted_text
     FROM tests t
     JOIN students st ON st.id = t.student_id
     JOIN subjects sb ON sb.id = t.subject_id
     LEFT JOIN test_papers tp ON tp.id = t.paper_id
     ${where}
     ORDER BY t.test_date DESC, t.id DESC`,
    params
  );
}

export interface LowScoreAlert {
  test_id: number;
  student_id: number;
  student_name: string;
  student_roll_no: string;
  subject_id: number;
  subject_name: string;
  test_date: string;
  topic: string;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  reason: string;
}

export async function buildHodReportData(options: {
  studentId?: number;
  dateFrom?: string;
  dateTo?: string;
  lowScoreThreshold: number;
}) {
  const tests = await getFilteredTests({
    studentId: options.studentId,
    dateFrom: options.dateFrom,
    dateTo: options.dateTo,
  });

  const activeStudents = await queryAll<Student>(
    options.studentId
      ? 'SELECT * FROM students WHERE id = ?'
      : 'SELECT * FROM students WHERE archived = 0 ORDER BY roll_no ASC',
    options.studentId ? [options.studentId] : []
  );

  const subjects = await queryAll<Subject>('SELECT * FROM subjects WHERE active = 1 ORDER BY sort_order ASC');

  const totalTests = tests.length;
  const overallAvg =
    totalTests > 0
      ? Math.round((tests.reduce((s, t) => s + t.percentage, 0) / totalTests) * 10) / 10
      : null;

  // Subject-wise standing within the filtered slice
  const subjectStanding = subjects
    .map((subj) => {
      const subTests = tests.filter((t) => t.subject_id === subj.id);
      const count = subTests.length;
      if (count === 0) {
        return {
          subject_id: subj.id,
          subject_name: subj.name,
          subject_code: subj.code,
          test_count: 0,
          average_percentage: null,
          highest_percentage: null,
          lowest_percentage: null,
          below_threshold_count: 0,
        };
      }
      return {
        subject_id: subj.id,
        subject_name: subj.name,
        subject_code: subj.code,
        test_count: count,
        average_percentage:
          Math.round((subTests.reduce((a, b) => a + b.percentage, 0) / count) * 10) / 10,
        highest_percentage: Math.max(...subTests.map((t) => t.percentage)),
        lowest_percentage: Math.min(...subTests.map((t) => t.percentage)),
        below_threshold_count: subTests.filter((t) => t.percentage < options.lowScoreThreshold)
          .length,
      };
    })
    .filter((s) => s.test_count > 0);

  // Per-student standing within the filtered slice
  const studentStanding = activeStudents.map((st) => {
    const stTests = tests.filter((t) => t.student_id === st.id);
    const count = stTests.length;
    const avg =
      count > 0
        ? Math.round((stTests.reduce((a, b) => a + b.percentage, 0) / count) * 10) / 10
        : null;
    const latest = count > 0 ? stTests[0] : null;
    const prev = count > 1 ? stTests[1] : null;
    const trendDelta =
      latest && prev ? Math.round((latest.percentage - prev.percentage) * 10) / 10 : null;

    let riskStatus: 'On Track' | 'Watch' | 'Needs Intervention' | 'No Data' = 'No Data';
    if (avg !== null) {
      if (avg < options.lowScoreThreshold || (latest && latest.percentage < options.lowScoreThreshold)) {
        riskStatus = 'Needs Intervention';
      } else if (avg < st.target_score - 10 || (trendDelta !== null && trendDelta <= -10)) {
        riskStatus = 'Watch';
      } else {
        riskStatus = 'On Track';
      }
    }

    return {
      student_id: st.id,
      name: st.name,
      roll_no: st.roll_no,
      target_score: st.target_score,
      test_count: count,
      average_percentage: avg,
      latest_percentage: latest ? latest.percentage : null,
      latest_subject: latest ? latest.subject_name : null,
      latest_date: latest ? latest.test_date : null,
      highest_percentage: count > 0 ? Math.max(...stTests.map((t) => t.percentage)) : null,
      lowest_percentage: count > 0 ? Math.min(...stTests.map((t) => t.percentage)) : null,
      trend_delta: trendDelta,
      risk_status: riskStatus,
    };
  });

  // Low-score alerts & sharp drops
  const alerts: LowScoreAlert[] = [];
  for (const t of tests) {
    if (t.percentage < options.lowScoreThreshold) {
      alerts.push({
        test_id: t.id,
        student_id: t.student_id,
        student_name: t.student_name || '',
        student_roll_no: t.student_roll_no || '',
        subject_id: t.subject_id,
        subject_name: t.subject_name || '',
        test_date: t.test_date,
        topic: t.topic,
        marks_obtained: t.marks_obtained,
        max_marks: t.max_marks,
        percentage: t.percentage,
        reason: `Below ${options.lowScoreThreshold}% threshold (${t.percentage}%)`,
      });
    }
  }

  // Date-wise trend (chronological)
  const byDate = new Map<string, { sum: number; count: number }>();
  for (const t of tests) {
    const entry = byDate.get(t.test_date) ?? { sum: 0, count: 0 };
    entry.sum += t.percentage;
    entry.count += 1;
    byDate.set(t.test_date, entry);
  }
  const dateTrends = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, val]) => ({
      date,
      average_percentage: Math.round((val.sum / val.count) * 10) / 10,
      test_count: val.count,
    }));

  // Most recent AI feedback items matching this scope
  const feedbackClauses: string[] = [];
  const feedbackParams: (string | number)[] = [];
  if (options.studentId) {
    feedbackClauses.push('student_id = ?');
    feedbackParams.push(options.studentId);
  }
  const recentFeedback = await queryAll<{
    id: number;
    scope_type: string;
    student_id: number | null;
    subject_id: number | null;
    test_id: number | null;
    summary: string;
    feedback_json: string;
    provider_used: string;
    created_at: string;
  }>(
    `SELECT id, scope_type, student_id, subject_id, test_id, summary, feedback_json, provider_used, created_at
     FROM ai_feedback
     ${feedbackClauses.length > 0 ? `WHERE ${feedbackClauses.join(' AND ')}` : ''}
     ORDER BY id DESC LIMIT 5`,
    feedbackParams
  );

  const selectedStudent = options.studentId
    ? await queryOne<Student>('SELECT * FROM students WHERE id = ?', [options.studentId])
    : null;

  return {
    generated_at: new Date().toISOString(),
    scope: options.studentId ? 'student' : 'batch',
    selected_student: selectedStudent,
    date_from: options.dateFrom || '',
    date_to: options.dateTo || '',
    low_score_threshold: options.lowScoreThreshold,
    kpis: {
      total_students: activeStudents.length,
      total_tests: totalTests,
      overall_average_percentage: overallAvg,
      low_score_count: alerts.length,
      students_needing_intervention: studentStanding.filter(
        (s) => s.risk_status === 'Needs Intervention'
      ).length,
    },
    subject_standing: subjectStanding,
    student_standing: studentStanding,
    low_score_alerts: alerts.slice(0, 20),
    date_trends: dateTrends,
    recent_ai_feedback: recentFeedback.map((f) => ({
      ...f,
      feedback: JSON.parse(f.feedback_json),
    })),
    tests,
  };
}
