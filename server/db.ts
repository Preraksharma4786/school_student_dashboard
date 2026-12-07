import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { Pool } from 'pg';
import { hashSecret } from './utils/auth.js';
import { calculateBoardGrade, calculatePercentage, formatIsoDate } from './utils/grading.js';
import { DEFAULT_SUBJECTS, SAMPLE_PAPERS, SAMPLE_STUDENTS, SAMPLE_TESTS } from './seedData.js';
import { deletePaperFile, ensurePaperStorage } from './storage.js';
import type { AIProviderType, TeacherSettings } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
export const UPLOADS_DIR = process.env.DATA_DIR
  ? path.join(DEFAULT_DATA_DIR, 'uploads')
  : path.join(__dirname, 'uploads');

let SQL: SqlJsStatic | null = null;
let dbInstance: Database | null = null;
let pgPool: Pool | null = null;
let activeDbPath = path.join(DEFAULT_DATA_DIR, 'boardtrack.sqlite');

function dateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatIsoDate(d);
}

function postgresSql(sql: string): string {
  let parameterIndex = 0;
  return sql.replace(/\?/g, () => `$${++parameterIndex}`);
}

function postgresConnectionString(connectionString: string): string {
  if (!process.env.SUPABASE_URL) return connectionString;

  const url = new URL(connectionString);
  for (const parameter of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey']) {
    url.searchParams.delete(parameter);
  }
  return url.toString();
}

async function initializePostgres(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to use the Supabase database.');
  }
  pgPool ??= new Pool({
    connectionString: postgresConnectionString(connectionString),
    max: process.env.VERCEL ? 1 : 10,
    ssl: process.env.SUPABASE_URL ? { rejectUnauthorized: false } : undefined,
  });
  pgPool.on('error', (err) => {
    console.error('Unexpected Supabase PostgreSQL pool error:', err);
  });

  const schemaPath = path.resolve(process.cwd(), 'server/schema.postgres.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pgPool.query(schemaSql);
  await ensurePaperStorage(UPLOADS_DIR);
}

export async function initDatabase(options?: {
  dbPath?: string;
  skipSampleSeed?: boolean;
}): Promise<void> {
  const usePostgres = Boolean(process.env.DATABASE_URL) && !options?.dbPath;
  if (process.env.VERCEL && !usePostgres) {
    throw new Error('DATABASE_URL must be configured for Vercel deployments.');
  }

  if (usePostgres) {
    await initializePostgres();
  } else {
    if (!SQL) SQL = await initSqlJs();
    fs.mkdirSync(DEFAULT_DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    activeDbPath = options?.dbPath || path.join(DEFAULT_DATA_DIR, 'boardtrack.sqlite');
    if (activeDbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(activeDbPath), { recursive: true });
    }

    if (activeDbPath !== ':memory:' && fs.existsSync(activeDbPath)) {
      dbInstance = new SQL.Database(fs.readFileSync(activeDbPath));
    } else {
      dbInstance = new SQL.Database();
    }
    dbInstance.run('PRAGMA foreign_keys = ON;');

    const directSchema = path.join(__dirname, 'schema.sql');
    const fallbackSchema = path.resolve(__dirname, '../server/schema.sql');
    const schemaPath = fs.existsSync(directSchema) ? directSchema : fallbackSchema;
    dbInstance.run(fs.readFileSync(schemaPath, 'utf8'));
  }

  await ensureDefaultSettings();
  await ensureDefaultSubjects();

  if (!options?.skipSampleSeed && (await getSetting('sample_seeded')) === null) {
    if (process.env.VERCEL) {
      await setSetting('sample_seeded', '0');
    } else {
      await seedSampleDataInternal();
      await setSetting('sample_seeded', '1');
    }
  }
  persistDb();
}

function getDb(): Database {
  if (!dbInstance) {
    throw new Error('SQLite database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

export function persistDb(): void {
  if (pgPool || !dbInstance || activeDbPath === ':memory:') return;
  const tmpPath = `${activeDbPath}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(dbInstance.export()));
  fs.renameSync(tmpPath, activeDbPath);
}

export async function queryAll<T extends object>(
  sql: string,
  params: (string | number | null)[] = []
): Promise<T[]> {
  if (pgPool) {
    const result = await pgPool.query(postgresSql(sql), params);
    return result.rows as T[];
  }

  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as unknown as T);
    return rows;
  } finally {
    stmt.free();
  }
}

export async function queryOne<T extends object>(
  sql: string,
  params: (string | number | null)[] = []
): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function runSql(
  sql: string,
  params: (string | number | null)[] = [],
  autoPersist = true
): Promise<number> {
  if (pgPool) {
    const isInsert = /^\s*INSERT\b/i.test(sql) && !/\bRETURNING\b/i.test(sql);
    const statement = postgresSql(sql) + (isInsert ? ' RETURNING id' : '');
    const result = await pgPool.query(statement, params);
    return Number(result.rows[0]?.id ?? 0);
  }

  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  const idRow = await queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  if (autoPersist) persistDb();
  return idRow?.id ?? 0;
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(
  key: string,
  value: string,
  autoPersist = true
): Promise<void> {
  if (pgPool) {
    await pgPool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value`,
      [key, value]
    );
    return;
  }
  await runSql(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
    autoPersist
  );
}

async function ensureDefaultSettings(): Promise<void> {
  const configuredPin = process.env.TEACHER_DEFAULT_PIN?.trim();
  if (!(await getSetting('pin_hash'))) {
    if (process.env.VERCEL && !configuredPin) {
      throw new Error('TEACHER_DEFAULT_PIN must be set before the first Vercel deployment.');
    }
    await setSetting('pin_hash', hashSecret(configuredPin || '202610'), false);
  }
  if (!(await getSetting('session_secret'))) {
    await setSetting('session_secret', crypto.randomBytes(32).toString('hex'), false);
  }
  if (!(await getSetting('teacher_name'))) {
    await setSetting('teacher_name', 'Class 10 Hostel Mentor', false);
  }
  if (!(await getSetting('institution_name'))) {
    await setSetting('institution_name', 'Class 10 Board Hostel Wing', false);
  }
  if (!(await getSetting('ai_provider'))) {
    const envProvider = (process.env.AI_PROVIDER as AIProviderType) || 'offline_heuristic';
    await setSetting('ai_provider', envProvider, false);
  }
  if (!(await getSetting('ai_model'))) {
    await setSetting('ai_model', process.env.AI_MODEL || 'gemini-3.8-flash', false);
  }
  if ((await getSetting('ai_api_key')) === null) {
    await setSetting('ai_api_key', process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '', false);
  }
  if ((await getSetting('ai_base_url')) === null) {
    await setSetting('ai_base_url', process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1', false);
  }
  if (!(await getSetting('low_score_threshold'))) {
    await setSetting('low_score_threshold', '60', false);
  }
  if (!(await getSetting('session_timeout_minutes'))) {
    await setSetting('session_timeout_minutes', '480', false);
  }
}

async function ensureDefaultSubjects(): Promise<void> {
  const existing = await queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM subjects');
  if ((existing?.cnt ?? 0) > 0) return;

  for (const subj of DEFAULT_SUBJECTS) {
    await runSql(
      `INSERT INTO subjects (name, code, color, max_default_marks, sort_order, active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [subj.name, subj.code, subj.color, subj.max_default_marks, subj.sort_order],
      false
    );
  }
}

export async function getPublicSettings(): Promise<TeacherSettings> {
  const rows = await queryAll<{ key: string; value: string }>(
    `SELECT key, value FROM settings
     WHERE key IN ('teacher_name', 'institution_name', 'ai_provider', 'ai_model',
       'ai_base_url', 'ai_api_key', 'low_score_threshold', 'session_timeout_minutes',
       'sample_seeded')`
  );
  const settings = new Map(rows.map((row) => [row.key, row.value]));
  const apiKey = settings.get('ai_api_key') || '';
  return {
    teacher_name: settings.get('teacher_name') || 'Class 10 Hostel Mentor',
    institution_name: settings.get('institution_name') || 'Class 10 Board Hostel Wing',
    ai_provider: (settings.get('ai_provider') as AIProviderType) || 'offline_heuristic',
    ai_model: settings.get('ai_model') || 'gemini-3.8-flash',
    ai_base_url: settings.get('ai_base_url') || 'https://api.openai.com/v1',
    has_api_key: apiKey.trim().length > 0,
    low_score_threshold: Number(settings.get('low_score_threshold') || '60'),
    session_timeout_minutes: Number(settings.get('session_timeout_minutes') || '480'),
    sample_seeded: settings.get('sample_seeded') === '1',
  };
}

export async function seedSampleDataInternal(): Promise<void> {
  await ensureDefaultSubjects();
  const now = new Date().toISOString();
  const subjectRows = await queryAll<{ id: number; name: string }>('SELECT id, name FROM subjects');
  const subjectByName = new Map(subjectRows.map((s) => [s.name, s.id]));
  const studentIdByRoll = new Map<string, number>();

  for (const st of SAMPLE_STUDENTS) {
    const existing = await queryOne<{ id: number }>('SELECT id FROM students WHERE roll_no = ?', [
      st.roll_no,
    ]);
    if (existing) {
      studentIdByRoll.set(st.roll_no, existing.id);
    } else {
      const id = await runSql(
        `INSERT INTO students (name, roll_no, target_score, notes, archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)`,
        [st.name, st.roll_no, st.target_score, st.notes, now, now],
        false
      );
      studentIdByRoll.set(st.roll_no, id);
    }
  }

  const paperIds: number[] = [];
  for (const paper of SAMPLE_PAPERS) {
    const subjectId = subjectByName.get(paper.subjectName) ?? null;
    const id = await runSql(
      `INSERT INTO test_papers (title, subject_id, test_date, topic, max_marks, question_text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [paper.title, subjectId, dateDaysAgo(paper.daysAgo), paper.topic, paper.max_marks, paper.question_text, now],
      false
    );
    paperIds.push(id);
  }

  for (const entry of SAMPLE_TESTS) {
    const studentId = studentIdByRoll.get(entry.roll_no);
    const subjectId = subjectByName.get(entry.subjectName);
    if (!studentId || !subjectId) continue;

    const testDate = dateDaysAgo(entry.daysAgo);
    const percentage = calculatePercentage(entry.marks, entry.max_marks);
    const paperId = entry.paperIndex !== undefined ? (paperIds[entry.paperIndex] ?? null) : null;
    await runSql(
      `INSERT INTO tests (
         student_id, subject_id, paper_id, test_date, topic,
         marks_obtained, max_marks, percentage, grade, remarks, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        studentId,
        subjectId,
        paperId,
        testDate,
        entry.topic,
        entry.marks,
        entry.max_marks,
        percentage,
        calculateBoardGrade(percentage),
        entry.remarks,
        now,
        now,
      ],
      false
    );
  }
}

export async function clearAllStudentAndTestData(): Promise<void> {
  const papers = await queryAll<{ file_path: string }>(
    `SELECT file_path FROM test_papers WHERE file_path != ''`
  );
  for (const paper of papers) {
    await deletePaperFile(paper.file_path, UPLOADS_DIR);
  }

  if (pgPool) {
    await pgPool.query('DELETE FROM ai_feedback; DELETE FROM tests; DELETE FROM test_papers; DELETE FROM students;');
  } else {
    const db = getDb();
    db.run('DELETE FROM ai_feedback; DELETE FROM tests; DELETE FROM test_papers; DELETE FROM students;');
  }
  await setSetting('sample_seeded', '0', false);
  persistDb();
}

export async function resetAndReseedSampleData(): Promise<void> {
  await clearAllStudentAndTestData();
  await seedSampleDataInternal();
  await setSetting('sample_seeded', '1', false);
  persistDb();
}
