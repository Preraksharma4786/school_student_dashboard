import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { getSetting } from './db.js';
import { createAuthMiddleware } from './utils/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createStudentsRouter } from './routes/students.js';
import { createSubjectsRouter } from './routes/subjects.js';
import { createTestsRouter } from './routes/tests.js';
import { createPapersRouter } from './routes/papers.js';
import { createAiRouter } from './routes/ai.js';
import { createReportsRouter } from './routes/reports.js';
import { createSettingsRouter } from './routes/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());

  const requireAuth = createAuthMiddleware(async () => (await getSetting('session_secret')) || '');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', createAuthRouter(requireAuth));

  // All student, subject, test, paper, AI, report, and settings endpoints are private
  app.use('/api/students', requireAuth, createStudentsRouter());
  app.use('/api/subjects', requireAuth, createSubjectsRouter());
  app.use('/api/tests', requireAuth, createTestsRouter());
  app.use('/api/papers', requireAuth, createPapersRouter());
  app.use('/api/ai', requireAuth, createAiRouter());
  app.use('/api/reports', requireAuth, createReportsRouter());
  app.use('/api/settings', requireAuth, createSettingsRouter());

  // Serve built Vite frontend in production mode
  const distDir = path.resolve(__dirname, '../dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled API request error:', err);
    if (res.headersSent) {
      next(err);
      return;
    }
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
