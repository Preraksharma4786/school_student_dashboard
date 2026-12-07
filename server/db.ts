import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { hashSecret } from './utils/auth.js';
import { calculateBoardGrade, calculatePercentage, formatIsoDate } from './utils/grading.js';
import { DEFAULT_SUBJECTS, SAMPLE_PAPERS, SAMPLE_STUDENTS, SAMPLE_TESTS } from './seedData.js';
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
let activeDbPath: string = path.join(DEFAULT_DATA_DIR, 'boardtrack.sqlite');

function dateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatIsoDate(d);
}

export async function initDatabase(options?: {
  dbPath?: string;
  skipSampleSeed?: boolean;
}): Promise<Database> {
  if (!SQL) {
    SQL = await initSqlJs();
  }

  fs.mkdirSync(DEFAULT_DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  activeDbPath = options?.dbPath || path.join(DEFAULT_DATA_DIR, 'boardtrack.sqlite');
  const dbDir = path.dirname(activeDbPath);
  if (activeDbPath !== ':memory:') {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  if (activeDbPath !== ':memory:' && fs.existsSync(activeDbPath)) {
    const fileBuffer = fs.readFileSync(activeDbPath);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');

  const directSchema = path.join(__dirname, 'schema.sql');
  const fallbackSchema = path.resolve(__dirname, '../server/schema.sql');
  const schemaPath = fs.existsSync(directSchema) ? directSchema : fallbackSchema;
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  dbInstance.run(schemaSql);

  ensureDefaultSettings();
  ensureDefaultSubjects();

  if (!options?.skipSampleSeed && getSetting('sample_seeded') === null) {
    seedSampleDataInternal();
    setSetting('sample_seeded', '1');
  }

  persistDb();
  return dbInstance;
}

export function getDb(): Database {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

export function persistDb(): void {
  if (!dbInstance || activeDbPath === ':memory:') return;
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${activeDbPath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, activeDbPath);
}

export function queryAll<T extends object>(
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T extends object>(
  sql: string,
  params: (string | number | null)[] = []
): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function runSql(
  sql: string,
  params: (string | number | null)[] = [],
  autoPersist = true
): number {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  const idRow = queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  if (autoPersist) {
    persistDb();
  }
  return idRow?.id ?? 0;
}

export function getSetting(key: string): string | null {
  const row = queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row ? row.value : null;
}

export function setSetting(key: string, value: string, autoPersist = true): void {
  runSql(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
    autoPersist
  );
}

function ensureDefaultSettings(): void {
  const defaultPin = process.env.TEACHER_DEFAULT_PIN?.trim() || '202610';
  if (!getSetting('pin_hash')) {
    setSetting('pin_hash', hashSecret(defaultPin), false);
  }
  if (!getSetting('session_secret')) {
    setSetting('session_secret', crypto.randomBytes(32).toString('hex'), false);
  }
  if (!getSetting('teacher_name')) {
    setSetting('teacher_name', 'Class 10 Hostel Mentor', false);
  }
  if (!getSetting('institution_name')) {
    setSetting('institution_name', 'Class 10 Board Hostel Wing', false);
  }
  if (!getSetting('ai_provider')) {
    const envProvider = (process.env.AI_PROVIDER as AIProviderType) || 'offline_heuristic';
    setSetting('ai_provider', envProvider, false);
  }
  if (!getSetting('ai_model')) {
    setSetting('ai_model', process.env.AI_MODEL || 'gemini-3.8-flash', false);
  }
  if (getSetting('ai_api_key') === null) {
    setSetting('ai_api_key', process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '', false);
  }
  if (getSetting('ai_base_url') === null) {
    setSetting('ai_base_url', process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1', false);
  }
  if (!getSetting('low_score_threshold')) {
    setSetting('low_score_threshold', '60', false);
  }
  if (!getSetting('session_timeout_minutes')) {
    setSetting('session_timeout_minutes', '480', false);
  }
}

function ensureDefaultSubjects(): void {
  const existing = queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM subjects');
  if ((existing?.cnt ?? 0) > 0) return;

  for (const subj of DEFAULT_SUBJECTS) {
    runSql(
      `INSERT INTO subjects (name, code, color, max_default_marks, sort_order, active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [subj.name, subj.code, subj.color, subj.max_default_marks, subj.sort_order],
      false
    );
  }
}

export function getPublicSettings(): TeacherSettings {
  const apiKey = getSetting('ai_api_key') || '';
  return {
    teacher_name: getSetting('teacher_name') || 'Class 10 Hostel Mentor',
    institution_name: getSetting('institution_name') || 'Class 10 Board Hostel Wing',
    ai_provider: (getSetting('ai_provider') as AIProviderType) || 'offline_heuristic',
    ai_model: getSetting('ai_model') || 'gemini-3.8-flash',
    ai_base_url: getSetting('ai_base_url') || 'https://api.openai.com/v1',
    has_api_key: apiKey.trim().length > 0,
    low_score_threshold: Number(getSetting('low_score_threshold') || '60'),
    session_timeout_minutes: Number(getSetting('session_timeout_minutes') || '480'),
    sample_seeded: getSetting('sample_seeded') === '1',
  };
}

export function seedSampleDataInternal(): void {
  ensureDefaultSubjects();
  const now = new Date().toISOString();

  const subjectRows = queryAll<{ id: number; name: string }>('SELECT id, name FROM subjects');
  const subjectByName = new Map(subjectRows.map((s) => [s.name, s.id]));

  const studentIdByRoll = new Map<string, number>();
  for (const st of SAMPLE_STUDENTS) {
    const existing = queryOne<{ id: number }>('SELECT id FROM students WHERE roll_no = ?', [
      st.roll_no,
    ]);
    if (existing) {
      studentIdByRoll.set(st.roll_no, existing.id);
    } else {
      const id = runSql(
        `INSERT INTO students (name, roll_no, target_score, notes, archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)`,
        [st.name, st.roll_no, st.target_score, st.notes, now, now],
        false
      );
      studentIdByRoll.set(st.roll_no, id);
    }
  }

  const paperIds: number[] = [];
  for (const p of SAMPLE_PAPERS) {
    const subjId = subjectByName.get(p.subjectName) ?? null;
    const testDate = dateDaysAgo(p.daysAgo);
    const id = runSql(
      `INSERT INTO test_papers (title, subject_id, test_date, topic, max_marks, question_text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [p.title, subjId, testDate, p.topic, p.max_marks, p.question_text, now],
      false
    );
    paperIds.push(id);
  }

  for (const entry of SAMPLE_TESTS) {
    const studentId = studentIdByRoll.get(entry.roll_no);
    const subjectId = subjectByName.get(entry.subjectName);
    if (!studentId || !subjectId) continue;

    const testDate = dateDaysAgo(entry.daysAgo);
    const pct = calculatePercentage(entry.marks, entry.max_marks);
    const grade = calculateBoardGrade(pct);
    const paperId =
      entry.paperIndex !== undefined ? (paperIds[entry.paperIndex] ?? null) : null;

    runSql(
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
        pct,
        grade,
        entry.remarks,
        now,
        now,
      ],
      false
    );
  }
}

export function clearAllStudentAndTestData(): void {
  const papers = queryAll<{ file_path: string }>(
    `SELECT file_path FROM test_papers WHERE file_path != ''`
  );
  for (const p of papers) {
    const full = path.join(UPLOADS_DIR, p.file_path);
    if (fs.existsSync(full)) {
      try {
        fs.unlinkSync(full);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  const db = getDb();
  db.run('DELETE FROM ai_feedback;');
  db.run('DELETE FROM tests;');
  db.run('DELETE FROM test_papers;');
  db.run('DELETE FROM students;');
  setSetting('sample_seeded', '0', false);
  persistDb();
}

export function resetAndReseedSampleData(): void {
  clearAllStudentAndTestData();
  seedSampleDataInternal();
  setSetting('sample_seeded', '1', false);
  persistDb();
}
