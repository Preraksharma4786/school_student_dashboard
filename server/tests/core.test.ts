import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { initDatabase } from '../db.js';
import { createApp } from '../app.js';
import { createSignedPaperUpload, isPaperStorageKey } from '../storage.js';
import { calculateBoardGrade, calculatePercentage, escapeCsvCell } from '../utils/grading.js';

test('signed paper uploads use a short-lived Supabase token and validate size', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousSecretKey = process.env.SUPABASE_SECRET_KEY;
  const previousAuthorizationJwt = process.env.SUPABASE_AUTHORIZATION_JWT;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://boardtrack-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = '';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test-key';
  process.env.SUPABASE_AUTHORIZATION_JWT = 'header.payload.signature';

  let requestUrl = '';
  let requestHeaders: HeadersInit | undefined;
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestHeaders = init?.headers;
    return new Response(
      JSON.stringify({
        url: '/object/upload/sign/boardtrack-papers/paper_123_0123456789abcdef.pdf?token=test-token',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const upload = await createSignedPaperUpload('exam.pdf', 1024);
    assert.equal(upload.bucket, 'boardtrack-papers');
    assert.equal(upload.token, 'test-token');
    assert.ok(isPaperStorageKey(upload.path));
    assert.match(requestUrl, /\/storage\/v1\/object\/upload\/sign\/boardtrack-papers\//);
    assert.equal(new Headers(requestHeaders).get('apikey'), 'sb_secret_test-key');
    assert.equal(
      new Headers(requestHeaders).get('authorization'),
      'Bearer header.payload.signature'
    );

    process.env.SUPABASE_SECRET_KEY = '';
    process.env.SUPABASE_AUTHORIZATION_JWT = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'header.payload.signature';
    await createSignedPaperUpload('legacy-key.pdf', 1024);
    assert.equal(new Headers(requestHeaders).get('apikey'), 'header.payload.signature');
    assert.equal(
      new Headers(requestHeaders).get('authorization'),
      'Bearer header.payload.signature'
    );

    await assert.rejects(
      createSignedPaperUpload('large.pdf', 15 * 1024 * 1024 + 1),
      /15 MB/
    );
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
    if (previousSecretKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousSecretKey;
    if (previousAuthorizationJwt === undefined) delete process.env.SUPABASE_AUTHORIZATION_JWT;
    else process.env.SUPABASE_AUTHORIZATION_JWT = previousAuthorizationJwt;
  }
});

test('grading & CSV utilities', () => {
  assert.equal(calculatePercentage(22.5, 25), 90);
  assert.equal(calculatePercentage(10, 25), 40);
  assert.equal(calculateBoardGrade(95), 'A1');
  assert.equal(calculateBoardGrade(85), 'A2');
  assert.equal(calculateBoardGrade(55), 'C1');
  assert.equal(calculateBoardGrade(28), 'E');
  assert.throws(() => calculatePercentage(30, 25));
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
});

test('end-to-end private API, test logging, AI feedback, and HOD reports', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boardtrack-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  await initDatabase({ dbPath });

  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
    s.on('error', reject);
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  let cookieHeader = '';

  async function req(p: string, init: RequestInit = {}) {
    const res = await fetch(`${baseUrl}${p}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      cookieHeader = setCookie.split(';')[0];
    }
    return res;
  }

  try {
    // 1. Unauthenticated requests must be rejected
    const unauthStatus = await req('/api/auth/status');
    assert.equal(unauthStatus.status, 200);
    assert.deepEqual(await unauthStatus.json(), { authenticated: false });

    const unauthStudents = await req('/api/students');
    assert.equal(unauthStudents.status, 401);

    const unauthReports = await req('/api/reports/summary');
    assert.equal(unauthReports.status, 401);

    // 2. Wrong PIN rejected
    const badLogin = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin: '000000' }),
    });
    assert.equal(badLogin.status, 401);

    // 3. Valid default PIN unlocks desk
    const goodLogin = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin: '202610' }),
    });
    assert.equal(goodLogin.status, 200);

    // 4. Sample data is seeded
    const stuRes = await req('/api/students');
    assert.equal(stuRes.status, 200);
    const stuData = (await stuRes.json()) as { students: Array<{ id: number; name: string }> };
    assert.equal(stuData.students.length, 6);

    const subjRes = await req('/api/subjects');
    const subjData = (await subjRes.json()) as { subjects: Array<{ id: number; name: string }> };
    assert.equal(subjData.subjects.length, 5);

    // 5. Add a new student & log a batch test
    const createStu = await req('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Vikram Rao',
        roll_no: 'H10-07',
        target_score: 88,
        notes: 'Needs trigonometry practice',
      }),
    });
    assert.equal(createStu.status, 201);
    const createdStuJson = (await createStu.json()) as { student: { id: number } };

    // Attach a test paper via multipart upload
    const form = new FormData();
    form.append('title', 'Unit Test — Triangles');
    form.append('subject_id', String(subjData.subjects[0].id));
    form.append('test_date', '2026-12-06');
    form.append('topic', 'Triangles (Ch. 6)');
    form.append('max_marks', '25');
    form.append(
      'question_text',
      'Q1. Prove Basic Proportionality Theorem (5 marks). Q2. Case study on similar triangles.'
    );

    const paperRes = await fetch(`${baseUrl}/api/papers`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
      body: form,
    });
    assert.equal(paperRes.status, 201);
    const paperJson = (await paperRes.json()) as { paper: { id: number } };

    const logTestRes = await req('/api/tests', {
      method: 'POST',
      body: JSON.stringify({
        student_id: createdStuJson.student.id,
        subject_id: subjData.subjects[0].id,
        paper_id: paperJson.paper.id,
        test_date: '2026-12-06',
        topic: 'Triangles (Ch. 6)',
        marks_obtained: 12,
        max_marks: 25,
        remarks: 'Struggled with BPT proof steps',
      }),
    });
    assert.equal(logTestRes.status, 201);
    const loggedJson = (await logTestRes.json()) as { tests: Array<{ id: number; percentage: number }> };
    assert.equal(loggedJson.tests[0].percentage, 48);

    // 6. Trigger on-demand AI feedback on that test with paper attached
    const aiRes = await req('/api/ai/feedback', {
      method: 'POST',
      body: JSON.stringify({
        scope_type: 'test',
        test_id: loggedJson.tests[0].id,
      }),
    });
    assert.equal(aiRes.status, 200);
    const aiJson = (await aiRes.json()) as {
      item: { feedback: { headline: string; board_readiness_steps: unknown[] } };
    };
    assert.ok(aiJson.item.feedback.headline.includes('Vikram Rao'));
    assert.ok(aiJson.item.feedback.board_readiness_steps.length >= 3);

    // 7. Verify HOD report summary & CSV export
    const repRes = await req('/api/reports/summary');
    assert.equal(repRes.status, 200);
    const repJson = (await repRes.json()) as { report: { kpis: { total_students: number } } };
    assert.equal(repJson.report.kpis.total_students, 7);

    const csvRes = await req('/api/reports/export.csv');
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Vikram Rao'));
    assert.ok(csvText.includes('Triangles (Ch. 6)'));

    // 8. Change PIN and verify old PIN stops working
    const pinChange = await req('/api/auth/change-pin', {
      method: 'POST',
      body: JSON.stringify({ currentPin: '202610', newPin: 'hostel99' }),
    });
    assert.equal(pinChange.status, 200);

    await req('/api/auth/logout', { method: 'POST' });
    cookieHeader = '';

    const oldPinAttempt = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin: '202610' }),
    });
    assert.equal(oldPinAttempt.status, 401);

    const newPinAttempt = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin: 'hostel99' }),
    });
    assert.equal(newPinAttempt.status, 200);

    // 9. Reset data removes sample + test students
    const resetRes = await req('/api/settings/reset-data', { method: 'POST' });
    assert.equal(resetRes.status, 200);
    const emptyStu = await req('/api/students');
    const emptyJson = (await emptyStu.json()) as { students: unknown[] };
    assert.equal(emptyJson.students.length, 0);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
