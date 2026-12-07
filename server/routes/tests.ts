import { Router } from 'express';
import { queryOne, runSql, persistDb } from '../db.js';
import { getFilteredTests } from '../services/analytics.js';
import { calculateBoardGrade, calculatePercentage } from '../utils/grading.js';
import type { TestRecord } from '../types.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createTestsRouter() {
  const router = Router();

  router.get('/', asyncHandler(async (req, res) => {
    const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
    const subjectId = req.query.subjectId ? Number(req.query.subjectId) : undefined;
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined;
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const tests = await getFilteredTests({ studentId, subjectId, dateFrom, dateTo, search });
    res.json({ tests });
  }));

  router.post('/', asyncHandler(async (req, res) => {
    const subjectId = Number(req.body?.subject_id);
    const paperId = req.body?.paper_id ? Number(req.body.paper_id) : null;
    const testDate = typeof req.body?.test_date === 'string' ? req.body.test_date.trim() : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const maxMarks = Number(req.body?.max_marks);

    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      res.status(400).json({ error: 'Please select a valid subject.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(testDate)) {
      res.status(400).json({ error: 'Valid test date (YYYY-MM-DD) is required.' });
      return;
    }
    if (!topic) {
      res.status(400).json({ error: 'Topic / chapter name is required.' });
      return;
    }
    if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
      res.status(400).json({ error: 'Maximum marks must be greater than 0.' });
      return;
    }

    const subj = await queryOne<{ id: number }>('SELECT id FROM subjects WHERE id = ?', [subjectId]);
    if (!subj) {
      res.status(404).json({ error: 'Selected subject not found.' });
      return;
    }

    const now = new Date().toISOString();

    // Support both batch entries array and single student entry
    const rawEntries: Array<{ student_id: number; marks_obtained: number; remarks?: string }> =
      Array.isArray(req.body?.entries)
        ? req.body.entries
        : [
            {
              student_id: Number(req.body?.student_id),
              marks_obtained: Number(req.body?.marks_obtained),
              remarks: typeof req.body?.remarks === 'string' ? req.body.remarks : '',
            },
          ];

    if (rawEntries.length === 0) {
      res.status(400).json({ error: 'Provide at least one student mark entry.' });
      return;
    }

    const createdIds: number[] = [];
    try {
      for (const entry of rawEntries) {
        const studentId = Number(entry.student_id);
        const marksObtained = Number(entry.marks_obtained);
        const remarks = typeof entry.remarks === 'string' ? entry.remarks.trim() : '';

        if (!Number.isInteger(studentId) || studentId <= 0) {
          throw new Error('Invalid student ID in test entries.');
        }
        const stu = await queryOne<{ id: number }>('SELECT id FROM students WHERE id = ?', [studentId]);
        if (!stu) {
          throw new Error(`Student ID ${studentId} not found.`);
        }

        const pct = calculatePercentage(marksObtained, maxMarks);
        const grade = calculateBoardGrade(pct);

        const id = await runSql(
          `INSERT INTO tests (
             student_id, subject_id, paper_id, test_date, topic,
             marks_obtained, max_marks, percentage, grade, remarks, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            studentId,
            subjectId,
            paperId,
            testDate,
            topic,
            marksObtained,
            maxMarks,
            pct,
            grade,
            remarks,
            now,
            now,
          ],
          false
        );
        createdIds.push(id);
      }
      persistDb();
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid test entry.' });
      return;
    }

    const createdTests = (await getFilteredTests({})).filter((t) => createdIds.includes(t.id));
    res.status(201).json({ tests: createdTests, count: createdTests.length });
  }));

  router.put('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid test ID.' });
      return;
    }

    const existing = await queryOne<TestRecord>('SELECT * FROM tests WHERE id = ?', [id]);
    if (!existing) {
      res.status(404).json({ error: 'Test record not found.' });
      return;
    }

    const subjectId =
      req.body?.subject_id !== undefined ? Number(req.body.subject_id) : existing.subject_id;
    const paperId =
      req.body?.paper_id !== undefined
        ? req.body.paper_id
          ? Number(req.body.paper_id)
          : null
        : existing.paper_id;
    const testDate =
      typeof req.body?.test_date === 'string' ? req.body.test_date.trim() : existing.test_date;
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : existing.topic;
    const marksObtained =
      req.body?.marks_obtained !== undefined
        ? Number(req.body.marks_obtained)
        : existing.marks_obtained;
    const maxMarks =
      req.body?.max_marks !== undefined ? Number(req.body.max_marks) : existing.max_marks;
    const remarks =
      typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : existing.remarks;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(testDate) || !topic) {
      res.status(400).json({ error: 'Valid test date and topic are required.' });
      return;
    }

    let pct: number;
    let grade: string;
    try {
      pct = calculatePercentage(marksObtained, maxMarks);
      grade = calculateBoardGrade(pct);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid marks.' });
      return;
    }

    const now = new Date().toISOString();
    await runSql(
      `UPDATE tests
       SET subject_id = ?, paper_id = ?, test_date = ?, topic = ?,
           marks_obtained = ?, max_marks = ?, percentage = ?, grade = ?,
           remarks = ?, updated_at = ?
       WHERE id = ?`,
      [
        subjectId,
        paperId,
        testDate,
        topic,
        marksObtained,
        maxMarks,
        pct,
        grade,
        remarks,
        now,
        id,
      ]
    );

    const updated = (await getFilteredTests({})).find((t) => t.id === id);
    res.json({ test: updated });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid test ID.' });
      return;
    }
    const existing = await queryOne<{ id: number }>('SELECT id FROM tests WHERE id = ?', [id]);
    if (!existing) {
      res.status(404).json({ error: 'Test record not found.' });
      return;
    }
    await runSql('DELETE FROM tests WHERE id = ?', [id]);
    res.json({ ok: true });
  }));

  return router;
}
