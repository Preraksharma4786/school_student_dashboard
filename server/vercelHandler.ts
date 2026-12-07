import type { Request, Response } from 'express';
import { createApp } from './app.js';
import { initDatabase } from './db.js';

const app = createApp();
let databaseReady: Promise<void> | undefined;

export async function vercelHandler(req: Request, res: Response): Promise<void> {
  databaseReady ??= initDatabase();
  try {
    await databaseReady;
    app(req, res);
  } catch (error) {
    console.error('Vercel API initialization failed:', error);
    res.status(500).json({ error: 'The application database is unavailable.' });
  }
}
