import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import { Pool } from 'pg';
import {
  ensurePaperStorage,
  isPaperStorageKey,
  savePaperFile,
} from '../storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, '..');
const sqlitePath = process.env.SOURCE_SQLITE_PATH || path.join(serverDir, 'data', 'boardtrack.sqlite');
const uploadsDir = process.env.SOURCE_UPLOADS_DIR || path.join(serverDir, 'uploads');
const safeSettings = [
  'teacher_name',
  'institution_name',
  'ai_provider',
  'ai_model',
  'ai_base_url',
  'low_score_threshold',
  'session_timeout_minutes',
  'sample_seeded',
];

const tables = [
  {
    name: 'subjects',
    columns: ['id', 'name', 'code', 'color', 'max_default_marks', 'sort_order', 'active'],
  },
  {
    name: 'students',
    columns: ['id', 'name', 'roll_no', 'target_score', 'notes', 'archived', 'created_at', 'updated_at'],
  },
  {
    name: 'test_papers',
    columns: [
      'id',
      'title',
      'subject_id',
      'test_date',
      'topic',
      'max_marks',
      'question_text',
      'file_name',
      'file_path',
      'file_mime',
      'file_size',
      'extracted_text',
      'created_at',
    ],
  },
  {
    name: 'tests',
    columns: [
      'id',
      'student_id',
      'subject_id',
      'paper_id',
      'test_date',
      'topic',
      'marks_obtained',
      'max_marks',
      'percentage',
      'grade',
      'remarks',
      'created_at',
      'updated_at',
    ],
  },
  {
    name: 'ai_feedback',
    columns: [
      'id',
      'scope_type',
      'student_id',
      'subject_id',
      'test_id',
      'date_from',
      'date_to',
      'provider_used',
      'model_used',
      'summary',
      'feedback_json',
      'created_at',
    ],
  },
] as const;

function readRows(db: Database, sql: string): Record<string, SqlValue>[] {
  const statement = db.prepare(sql);
  try {
    const rows: Record<string, SqlValue>[] = [];
    while (statement.step()) rows.push(statement.getAsObject());
    return rows;
  } finally {
    statement.free();
  }
}

async function copyPaperFiles(db: Database): Promise<number> {
  const papers = readRows(db, "SELECT id, file_path, file_name, file_mime FROM test_papers WHERE file_path != ''");
  await ensurePaperStorage(uploadsDir);

  for (const paper of papers) {
    const key = paper.file_path;
    if (typeof key !== 'string' || !isPaperStorageKey(key)) {
      throw new Error(`Paper ${paper.id} has an invalid local file reference.`);
    }

    let buffer: Buffer;
    try {
      buffer = await fs.readFile(path.join(uploadsDir, path.basename(key)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error(`Paper ${paper.id} file is missing from ${uploadsDir}.`);
      }
      throw error;
    }
    await savePaperFile(
      key,
      buffer,
      typeof paper.file_mime === 'string' ? paper.file_mime : '',
      uploadsDir,
      true
    );
  }

  return papers.length;
}

async function migrateRows(
  db: Database,
  pool: Pool,
  table: (typeof tables)[number]
): Promise<number> {
  const rows = readRows(db, `SELECT ${table.columns.join(', ')} FROM ${table.name}`);
  const columns = [...table.columns];
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  const updates = columns
    .filter((column) => column !== 'id')
    .map((column) => `${column} = EXCLUDED.${column}`)
    .join(', ');
  const sql = `INSERT INTO ${table.name} (${columns.join(', ')})
    VALUES (${placeholders})
    ON CONFLICT (id) DO UPDATE SET ${updates}`;

  for (const row of rows) {
    await pool.query(sql, columns.map((column) => row[column]));
  }
  return rows.length;
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Set DATABASE_URL before running this migration.');
  const apiKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const authorizationJwt =
    process.env.SUPABASE_AUTHORIZATION_JWT || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.SUPABASE_URL || !apiKey || !authorizationJwt) {
    throw new Error(
      'Set SUPABASE_URL, a Supabase API key, and a valid Authorization JWT before running this migration.'
    );
  }
  try {
    await fs.access(sqlitePath);
  } catch {
    throw new Error(`SQLite database not found at ${sqlitePath}.`);
  }

  const SQL = await initSqlJs();
  const db = new SQL.Database(await fs.readFile(sqlitePath));
  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 1,
  });

  try {
    const schema = await fs.readFile(path.join(serverDir, 'schema.postgres.sql'), 'utf8');
    await pool.query(schema);
    const paperFiles = await copyPaperFiles(db);
    await pool.query('BEGIN');

    try {
      const settings = readRows(
        db,
        `SELECT key, value FROM settings WHERE key IN (${safeSettings.map((key) => `'${key}'`).join(', ')})`
      );
      for (const setting of settings) {
        await pool.query(
          `INSERT INTO settings (key, value) VALUES ($1, $2)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          [setting.key, setting.value]
        );
      }

      const counts: Record<string, number> = {};
      for (const table of tables) {
        counts[table.name] = await migrateRows(db, pool, table);
      }

      for (const table of tables) {
        await pool.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'),
            COALESCE((SELECT MAX(id) FROM ${table.name}), 1),
            EXISTS (SELECT 1 FROM ${table.name}))`,
          [table.name]
        );
      }

      await pool.query('COMMIT');
      console.log(
        `Migrated ${counts.students} students, ${counts.subjects} subjects, ${counts.tests} tests, ` +
          `${counts.test_papers} papers (${paperFiles} files), and ${counts.ai_feedback} feedback records.`
      );
      console.log('Sensitive settings (PIN hash, session secret, and AI API keys) were not migrated.');
    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }
  } finally {
    db.close();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Supabase migration failed:', error);
  process.exitCode = 1;
});
