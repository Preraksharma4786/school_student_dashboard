import { Router } from 'express';
import { getPublicSettings, queryAll, queryOne, runSql } from '../db.js';
import { getFilteredTests } from '../services/analytics.js';
import { generateAcademicFeedback } from '../ai/providers.js';
import type { Student, Subject, TestPaper, TestRecord } from '../types.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createAiRouter() {
  const router = Router();

  router.get('/history', asyncHandler(async (req, res) => {
    const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
    const scopeType = typeof req.query.scopeType === 'string' ? req.query.scopeType : undefined;

    const clauses: string[] = [];
    const params: (string | number)[] = [];
    if (studentId) {
      clauses.push('af.student_id = ?');
      params.push(studentId);
    }
    if (scopeType) {
      clauses.push('af.scope_type = ?');
      params.push(scopeType);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await queryAll<{
      id: number;
      scope_type: 'test' | 'student' | 'subject' | 'batch';
      student_id: number | null;
      student_name: string | null;
      subject_id: number | null;
      subject_name: string | null;
      test_id: number | null;
      date_from: string;
      date_to: string;
      provider_used: string;
      model_used: string;
      summary: string;
      feedback_json: string;
      created_at: string;
    }>(
      `SELECT af.*, st.name AS student_name, sb.name AS subject_name
       FROM ai_feedback af
       LEFT JOIN students st ON st.id = af.student_id
       LEFT JOIN subjects sb ON sb.id = af.subject_id
       ${where}
       ORDER BY af.id DESC LIMIT 25`,
      params
    );

    res.json({
      items: rows.map((r) => ({
        ...r,
        feedback: JSON.parse(r.feedback_json),
      })),
    });
  }));

  router.post('/feedback', asyncHandler(async (req, res) => {
    try {
      const scopeType = req.body?.scope_type as 'test' | 'student' | 'subject' | 'batch';
      if (!['test', 'student', 'subject', 'batch'].includes(scopeType)) {
        res.status(400).json({ error: 'Invalid scope_type. Must be test, student, subject, or batch.' });
        return;
      }

      const testId = req.body?.test_id ? Number(req.body.test_id) : null;
      const studentId = req.body?.student_id ? Number(req.body.student_id) : null;
      const subjectId = req.body?.subject_id ? Number(req.body.subject_id) : null;
      const dateFrom = typeof req.body?.date_from === 'string' ? req.body.date_from : '';
      const dateTo = typeof req.body?.date_to === 'string' ? req.body.date_to : '';
      const teacherFocusNote =
        typeof req.body?.teacher_focus_note === 'string' ? req.body.teacher_focus_note : '';

      const settings = await getPublicSettings();
      let targetTest: TestRecord | null = null;
      let student: Student | null = null;
      let subject: Subject | null = null;
      let relatedTests: TestRecord[] = [];

      if (scopeType === 'test') {
        if (!testId) {
          res.status(400).json({ error: 'test_id is required for single-test feedback.' });
          return;
        }
        targetTest = (await getFilteredTests({})).find((t) => t.id === testId) ?? null;
        if (!targetTest) {
          res.status(404).json({ error: 'Test record not found.' });
          return;
        }
        student = await queryOne<Student>('SELECT * FROM students WHERE id = ?', [targetTest.student_id]);
        subject = await queryOne<Subject>('SELECT * FROM subjects WHERE id = ?', [targetTest.subject_id]);
        relatedTests = await getFilteredTests({
          studentId: targetTest.student_id,
          subjectId: targetTest.subject_id,
        });
      } else if (scopeType === 'student') {
        if (!studentId) {
          res.status(400).json({ error: 'student_id is required for student feedback.' });
          return;
        }
        student = await queryOne<Student>('SELECT * FROM students WHERE id = ?', [studentId]);
        if (!student) {
          res.status(404).json({ error: 'Student not found.' });
          return;
        }
        if (subjectId) {
          subject = await queryOne<Subject>('SELECT * FROM subjects WHERE id = ?', [subjectId]);
        }
        relatedTests = await getFilteredTests({
          studentId,
          subjectId: subjectId || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        });
      } else if (scopeType === 'subject') {
        if (!subjectId) {
          res.status(400).json({ error: 'subject_id is required for subject feedback.' });
          return;
        }
        subject = await queryOne<Subject>('SELECT * FROM subjects WHERE id = ?', [subjectId]);
        if (!subject) {
          res.status(404).json({ error: 'Subject not found.' });
          return;
        }
        relatedTests = await getFilteredTests({
          subjectId,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        });
      } else {
        relatedTests = await getFilteredTests({
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        });
      }

      if (relatedTests.length === 0 && !targetTest) {
        res.status(400).json({
          error: 'No test records match this selection yet. Log at least one test first.',
        });
        return;
      }

      // Collect unique attached papers referenced by these tests
      const paperIds = Array.from(
        new Set(
          [targetTest?.paper_id, ...relatedTests.map((t) => t.paper_id)].filter(
            (id): id is number => typeof id === 'number' && id > 0
          )
        )
      );
      const papers: TestPaper[] = [];
      for (const pid of paperIds) {
        const p = await queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [pid]);
        if (p) papers.push(p);
      }

      const result = await generateAcademicFeedback({
        scope_type: scopeType,
        student,
        subject,
        targetTest,
        relatedTests,
        papers,
        dateFrom,
        dateTo,
        lowScoreThreshold: settings.low_score_threshold,
        teacherFocusNote,
      });

      const now = new Date().toISOString();
      const insertedId = await runSql(
        `INSERT INTO ai_feedback (
           scope_type, student_id, subject_id, test_id, date_from, date_to,
           provider_used, model_used, summary, feedback_json, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          scopeType,
          student?.id ?? null,
          subject?.id ?? null,
          targetTest?.id ?? null,
          dateFrom,
          dateTo,
          result.provider_used,
          result.model_used,
          result.feedback.headline,
          JSON.stringify(result.feedback),
          now,
        ]
      );

      res.json({
        item: {
          id: insertedId,
          scope_type: scopeType,
          student_id: student?.id ?? null,
          student_name: student?.name ?? null,
          subject_id: subject?.id ?? null,
          subject_name: subject?.name ?? null,
          test_id: targetTest?.id ?? null,
          date_from: dateFrom,
          date_to: dateTo,
          provider_used: result.provider_used,
          model_used: result.model_used,
          summary: result.feedback.headline,
          feedback: result.feedback,
          created_at: now,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate AI feedback.',
      });
    }
  }));

  return router;
}
