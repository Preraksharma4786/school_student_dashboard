import type { Request, Response } from 'express';
import { createApp } from '../server/app.js';
import { initDatabase } from '../server/db.js';

const app = createApp();
let databaseReady: Promise<void> | undefined;

export default async function handler(req: Request, res: Response): Promise<void> {
  databaseReady ??= initDatabase();
  try {
    await databaseReady;
    app(req, res);
  } catch (error) {
    console.error('Vercel API initialization failed:', error);
    res.status(500).json({ error: 'The application database is unavailable.' });
  }
}
