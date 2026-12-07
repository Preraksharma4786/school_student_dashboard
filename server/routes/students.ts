import { Router } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { getFilteredTests, getStudentSummaries } from '../services/analytics.js';
import type { Student } from '../types.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createStudentsRouter() {
  const router = Router();

  router.get('/', asyncHandler(async (req, res) => {
    const includeArchived = req.query.includeArchived === '1' || req.query.includeArchived === 'true';
    const summaries = await getStudentSummaries(includeArchived);
    res.json({ students: summaries });
  }));

  router.get('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }
    const summaries = await getStudentSummaries(true);
    const student = summaries.find((s) => s.id === id);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const tests = await getFilteredTests({ studentId: id });
    const feedbackRows = await queryAll<{
      id: number;
      scope_type: string;
      test_id: number | null;
      subject_id: number | null;
      provider_used: string;
      model_used: string;
      summary: string;
      feedback_json: string;
      created_at: string;
    }>(
      `SELECT id, scope_type, test_id, subject_id, provider_used, model_used, summary, feedback_json, created_at
       FROM ai_feedback WHERE student_id = ? ORDER BY id DESC LIMIT 10`,
      [id]
    );
    const feedbacks = feedbackRows.map((f) => ({ ...f, feedback: JSON.parse(f.feedback_json) }));

    res.json({ student, tests, feedbacks });
  }));

  router.post('/', asyncHandler(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rollNo = typeof req.body?.roll_no === 'string' ? req.body.roll_no.trim() : '';
    const targetScore = Number(req.body?.target_score ?? 90);
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

    if (!name || !rollNo) {
      res.status(400).json({ error: 'Student name and Roll/ID are required.' });
      return;
    }
    if (!Number.isFinite(targetScore) || targetScore < 33 || targetScore > 100) {
      res.status(400).json({ error: 'Target score must be between 33 and 100.' });
      return;
    }

    const dup = await queryOne<{ id: number }>('SELECT id FROM students WHERE LOWER(roll_no) = LOWER(?)', [
      rollNo,
    ]);
    if (dup) {
      res.status(409).json({ error: `A student with Roll/ID "${rollNo}" already exists.` });
      return;
    }

    const now = new Date().toISOString();
    const id = await runSql(
      `INSERT INTO students (name, roll_no, target_score, notes, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [name, rollNo, Math.round(targetScore), notes, now, now]
    );
    const created = await queryOne<Student>('SELECT * FROM students WHERE id = ?', [id]);
    res.status(201).json({ student: created });
  }));

  router.put('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }
    const existing = await queryOne<Student>('SELECT * FROM students WHERE id = ?', [id]);
    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const name =
      typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
    const rollNo =
      typeof req.body?.roll_no === 'string' ? req.body.roll_no.trim() : existing.roll_no;
    const targetScore =
      req.body?.target_score !== undefined
        ? Number(req.body.target_score)
        : existing.target_score;
    const notes =
      typeof req.body?.notes === 'string' ? req.body.notes.trim() : existing.notes;
    const archived =
      req.body?.archived !== undefined ? (req.body.archived ? 1 : 0) : existing.archived;

    if (!name || !rollNo) {
      res.status(400).json({ error: 'Student name and Roll/ID cannot be empty.' });
      return;
    }
    if (!Number.isFinite(targetScore) || targetScore < 33 || targetScore > 100) {
      res.status(400).json({ error: 'Target score must be between 33 and 100.' });
      return;
    }

    const dup = await queryOne<{ id: number }>(
      'SELECT id FROM students WHERE LOWER(roll_no) = LOWER(?) AND id != ?',
      [rollNo, id]
    );
    if (dup) {
      res.status(409).json({ error: `Another student already has Roll/ID "${rollNo}".` });
      return;
    }

    const now = new Date().toISOString();
    await runSql(
      `UPDATE students
       SET name = ?, roll_no = ?, target_score = ?, notes = ?, archived = ?, updated_at = ?
       WHERE id = ?`,
      [name, rollNo, Math.round(targetScore), notes, archived, now, id]
    );
    const updated = await queryOne<Student>('SELECT * FROM students WHERE id = ?', [id]);
    res.json({ student: updated });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }
    const existing = await queryOne<Student>('SELECT * FROM students WHERE id = ?', [id]);
    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    await runSql('DELETE FROM students WHERE id = ?', [id]);
    res.json({ ok: true });
  }));

  return router;
}
