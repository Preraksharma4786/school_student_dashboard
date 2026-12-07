import { Router } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import type { Subject } from '../types.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createSubjectsRouter() {
  const router = Router();

  router.get('/', asyncHandler(async (_req, res) => {
    const subjects = await queryAll<Subject>(
      'SELECT * FROM subjects ORDER BY sort_order ASC, name ASC'
    );
    res.json({ subjects });
  }));

  router.post('/', asyncHandler(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const color = typeof req.body?.color === 'string' ? req.body.color.trim() : '#1d4ed8';
    const maxDefault = Number(req.body?.max_default_marks ?? 25);

    if (!name) {
      res.status(400).json({ error: 'Subject name is required.' });
      return;
    }
    if (!Number.isFinite(maxDefault) || maxDefault <= 0 || maxDefault > 500) {
      res.status(400).json({ error: 'Default max marks must be between 1 and 500.' });
      return;
    }

    const dup = await queryOne<{ id: number }>(
      'SELECT id FROM subjects WHERE LOWER(name) = LOWER(?)',
      [name]
    );
    if (dup) {
      res.status(409).json({ error: `Subject "${name}" already exists.` });
      return;
    }

    const maxOrder = await queryOne<{ m: number | null }>('SELECT MAX(sort_order) AS m FROM subjects');
    const id = await runSql(
      `INSERT INTO subjects (name, code, color, max_default_marks, sort_order, active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [name, code, color, Math.round(maxDefault), (maxOrder?.m ?? 0) + 1]
    );
    const subject = await queryOne<Subject>('SELECT * FROM subjects WHERE id = ?', [id]);
    res.status(201).json({ subject });
  }));

  router.put('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid subject ID.' });
      return;
    }
    const existing = await queryOne<Subject>('SELECT * FROM subjects WHERE id = ?', [id]);
    if (!existing) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : existing.code;
    const color = typeof req.body?.color === 'string' ? req.body.color.trim() : existing.color;
    const maxDefault =
      req.body?.max_default_marks !== undefined
        ? Number(req.body.max_default_marks)
        : existing.max_default_marks;
    const active =
      req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;

    if (!name) {
      res.status(400).json({ error: 'Subject name cannot be empty.' });
      return;
    }
    if (!Number.isFinite(maxDefault) || maxDefault <= 0 || maxDefault > 500) {
      res.status(400).json({ error: 'Default max marks must be between 1 and 500.' });
      return;
    }

    const dup = await queryOne<{ id: number }>(
      'SELECT id FROM subjects WHERE LOWER(name) = LOWER(?) AND id != ?',
      [name, id]
    );
    if (dup) {
      res.status(409).json({ error: `Another subject named "${name}" already exists.` });
      return;
    }

    await runSql(
      `UPDATE subjects SET name = ?, code = ?, color = ?, max_default_marks = ?, active = ? WHERE id = ?`,
      [name, code, color, Math.round(maxDefault), active, id]
    );
    const updated = await queryOne<Subject>('SELECT * FROM subjects WHERE id = ?', [id]);
    res.json({ subject: updated });
  }));

  return router;
}
