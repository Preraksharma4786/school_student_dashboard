import { Router } from 'express';
import multer from 'multer';
import { queryAll, queryOne, runSql, UPLOADS_DIR } from '../db.js';
import {
  createSignedPaperUpload,
  createPaperStorageKey,
  deletePaperFile,
  isPaperStorageKey,
  readPaperFile,
  savePaperFile,
} from '../storage.js';
import { extractPaperText } from '../utils/paperExtractor.js';
import type { TestPaper } from '../types.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/plain',
  'text/markdown',
]);

const upload = multer({
  storage: multer.memoryStorage(),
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

  router.get('/', asyncHandler(async (_req, res) => {
    const papers = await queryAll<TestPaper & { subject_name?: string }>(
      `SELECT tp.*, sb.name AS subject_name
       FROM test_papers tp
       LEFT JOIN subjects sb ON sb.id = tp.subject_id
       ORDER BY tp.test_date DESC, tp.id DESC`
    );
    res.json({ papers });
  }));

  router.post('/upload-url', asyncHandler(async (req, res) => {
    const fileName = typeof req.body?.file_name === 'string' ? req.body.file_name.trim() : '';
    const mimeType = typeof req.body?.file_mime === 'string' ? req.body.file_mime : '';
    const fileSize = Number(req.body?.file_size);
    if (
      !fileName ||
      (!ALLOWED_MIME.has(mimeType) && !/\.(pdf|png|jpe?g|webp|txt|md)$/i.test(fileName))
    ) {
      res.status(400).json({ error: 'Only PDF, PNG/JPG/WEBP images, or TXT/MD question files are supported.' });
      return;
    }
    if (!Number.isInteger(fileSize) || fileSize <= 0 || fileSize > 15 * 1024 * 1024) {
      res.status(400).json({ error: 'Paper file must be between 1 byte and 15 MB.' });
      return;
    }

    res.json({
      upload: await createSignedPaperUpload(fileName, fileSize),
    });
  }));

  router.post('/', upload.single('file'), asyncHandler(async (req, res) => {
    let savedFileKey: string | null = null;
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
      const submittedFilePath =
        typeof req.body?.file_path === 'string' ? req.body.file_path : '';
      const submittedFileName =
        typeof req.body?.file_name === 'string' ? req.body.file_name : '';
      const submittedFileMime =
        typeof req.body?.file_mime === 'string' ? req.body.file_mime : '';
      const submittedFileSize = Number(req.body?.file_size);

      const file = req.file;
      if (!title && !file && !submittedFilePath && !questionText) {
        res.status(400).json({ error: 'Provide a paper title, question text, or upload a file.' });
        return;
      }

      let extractedText = '';
      if (file) {
        extractedText = await extractPaperText(file.buffer, file.originalname, file.mimetype);
        const storageKey = createPaperStorageKey(file.originalname);
        await savePaperFile(storageKey, file.buffer, file.mimetype, UPLOADS_DIR);
        savedFileKey = storageKey;
      } else if (submittedFilePath) {
        if (!isPaperStorageKey(submittedFilePath)) {
          res.status(400).json({ error: 'Invalid uploaded file reference.' });
          return;
        }
        const storedFile = await readPaperFile(submittedFilePath, UPLOADS_DIR);
        savedFileKey = submittedFilePath;
        extractedText = await extractPaperText(storedFile, submittedFileName, submittedFileMime);
      }

      const finalTitle =
        title ||
        (file
          ? file.originalname.replace(/\.[^.]+$/, '')
          : submittedFileName
            ? submittedFileName.replace(/\.[^.]+$/, '')
            : `${topic} (${testDate})`);
      const now = new Date().toISOString();

      const id = await runSql(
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
          file?.originalname || submittedFileName,
          savedFileKey || '',
          file?.mimetype || submittedFileMime,
          file?.size || (Number.isFinite(submittedFileSize) ? submittedFileSize : 0),
          extractedText,
          now,
        ]
      );

      const paper = await queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [id]);
      res.status(201).json({ paper });
    } catch (err) {
      if (savedFileKey) await deletePaperFile(savedFileKey, UPLOADS_DIR);
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save test paper.',
      });
    }
  }));

  router.get('/:id/file', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid paper ID.' });
      return;
    }
    const paper = await queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [id]);
    if (!paper || !paper.file_path) {
      res.status(404).json({ error: 'Attached file not found.' });
      return;
    }

    const file = await readPaperFile(paper.file_path, UPLOADS_DIR);
    if (paper.file_mime) {
      res.setHeader('Content-Type', paper.file_mime);
    }
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${paper.file_name.replace(/"/g, '')}"`
    );
    res.send(file);
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid paper ID.' });
      return;
    }
    const paper = await queryOne<TestPaper>('SELECT * FROM test_papers WHERE id = ?', [id]);
    if (!paper) {
      res.status(404).json({ error: 'Test paper not found.' });
      return;
    }
    if (paper.file_path) {
      await deletePaperFile(paper.file_path, UPLOADS_DIR);
    }
    await runSql('DELETE FROM test_papers WHERE id = ?', [id]);
    res.json({ ok: true });
  }));

  return router;
}
