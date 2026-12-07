import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { queryAll, queryOne, runSql, UPLOADS_DIR } from '../db.js';
import { extractPaperText } from '../utils/paperExtractor.js';
import type { TestPaper } from '../types.js';

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/plain',
  'text/markdown',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const id = crypto.randomBytes(8).toString('hex');
    cb(null, `paper_${Date.now()}_${id}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype) || /\.(pdf|png|jpe?g|webp|txt|md)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PNG/JPG/WEBP images, or TXT/MD question files are supported.'));
    }
  },
});

export function createPapersRouter() {
  const router = Router();

  router.get('/', (_req, res) => {
    const papers = queryAll<TestPaper & { subject_name?: string }>(
      `SELECT tp.*, sb.name AS subject_name
       FROM test_papers tp
       LEFT JOIN subjects sb ON sb.id = tp.subject_id
       ORDER BY tp.test_date DESC, tp.id DESC`
    );
    res.json({ papers });
  });

  router.post('/', upload.single('file'), async (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const subjectId = req.body?.subject_id ? Number(req.body.subject_id) : null;
      const testDate =
        typeof req.body?.test_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.test_date)
          ? req.body.test_date
          : new Date().toISOString().slice(0, 10);
      const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : 'General Topic';
      const maxMarks = Number(req.body?.max_marks ?? 25);
      const questionText =
        typeof req.body?.question_text === 'string' ? req.body.question_text.trim() : '';

      const file = req.file;
      if (!title && !file && !questionText) {
        res.status(400).json({ error: 'Provide a paper title, question text, or upload a file.' });
        return;
      }

      let extractedText = '';
      if (file) {
        extractedText = await extractPaperText(file.path, file.mimetype);
      }

      const finalTitle =
        title || (file ? file.originalname.replace(/\.[^.]+$/, '') : `${topic} (${testDate})`);
      const now = new Date().toISOString();

      const id = runSql(
        `INSERT INTO test_papers (
           title, subject_id, test_date, topic, max_marks, question_text,
           file_name, file_path, file_mime, file_size, extracted_text, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          finalTitle,
          subjectId,
          testDate,
          topic,
          Number.isFinite(maxMarks) && maxMarks > 0 ? maxMarks : 25,
          questionText,
          file?.originalname || '',
          file?.filename || '',
          file?.mimetype || '',
          file?.size || 0,
          extractedText,
          now,
        ]
      );

      const paper = queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [id]);
      res.status(201).json({ paper });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save test paper.',
      });
    }
  });

  router.get('/:id/file', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid paper ID.' });
      return;
    }
    const paper = queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [id]);
    if (!paper || !paper.file_path) {
      res.status(404).json({ error: 'Attached file not found.' });
      return;
    }

    const fullPath = path.join(UPLOADS_DIR, path.basename(paper.file_path));
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Uploaded file is missing from disk.' });
      return;
    }

    if (paper.file_mime) {
      res.setHeader('Content-Type', paper.file_mime);
    }
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${paper.file_name.replace(/"/g, '')}"`
    );
    res.sendFile(fullPath);
  });

  router.delete('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid paper ID.' });
      return;
    }
    const paper = queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [id]);
    if (!paper) {
      res.status(404).json({ error: 'Test paper not found.' });
      return;
    }
    if (paper.file_path) {
      const fullPath = path.join(UPLOADS_DIR, path.basename(paper.file_path));
      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
        } catch {
          // Ignore file unlink failure
        }
      }
    }
    runSql('DELETE FROM test_papers WHERE id = ?', [id]);
    res.json({ ok: true });
  });

  return router;
}
