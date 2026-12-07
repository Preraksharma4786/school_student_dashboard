import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'boardtrack-papers';
const MAX_FILE_SIZE = 15 * 1024 * 1024;

type StorageConfig = {
  url: string;
  apiKey: string;
  authorizationToken: string;
};

function getConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.SUPABASE_SECRET_KEY || serviceRoleKey;
  const authorizationToken = process.env.SUPABASE_AUTHORIZATION_JWT || serviceRoleKey;
  if (!url || !authorizationToken || !apiKey) return null;
  if (authorizationToken.split('.').length !== 3) {
    throw new Error('SUPABASE_AUTHORIZATION_JWT must be a valid JWT.');
  }
  return { url, apiKey, authorizationToken };
}

function objectPath(key: string): string {
  const normalized = key.replace(/\\/g, '/');
  if (!normalized || normalized.split('/').some((part) => part === '..')) {
    throw new Error('Invalid paper storage path.');
  }
  return normalized.split('/').map(encodeURIComponent).join('/');
}

function authHeaders(config: StorageConfig): HeadersInit {
  return {
    apikey: config.apiKey,
    Authorization: `Bearer ${config.authorizationToken}`,
  };
}

async function ensureStorageBucket(config: StorageConfig): Promise<void> {
  const bucketResponse = await fetch(
    `${config.url}/storage/v1/bucket/${encodeURIComponent(BUCKET)}`,
    { headers: authHeaders(config) }
  );
  if (bucketResponse.ok) return;
  if (bucketResponse.status !== 404) {
    const detail = await storageErrorDetail(bucketResponse);
    throw new Error(`Could not check Supabase Storage bucket (${bucketResponse.status})${detail}.`);
  }

  const createResponse = await fetch(`${config.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: { ...authHeaders(config), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: false,
      file_size_limit: MAX_FILE_SIZE,
    }),
  });
  if (!createResponse.ok && createResponse.status !== 409) {
    const detail = await storageErrorDetail(createResponse);
    throw new Error(`Could not create Supabase Storage bucket (${createResponse.status})${detail}.`);
  }
}

async function storageErrorDetail(response: Response): Promise<string> {
  const body = await response.text();
  if (!body) return '';

  try {
    const payload = JSON.parse(body) as { error?: unknown; message?: unknown };
    const message = [payload.message, payload.error].find(
      (value): value is string => typeof value === 'string'
    );
    if (!message) return '';
    const safeMessage = message
      .replace(/\b(?:eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+|sb_(?:secret|publishable)_[A-Za-z0-9_-]+)\b/g, '[redacted]')
      .slice(0, 160);
    return safeMessage ? `: ${safeMessage}` : '';
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return '';
  }
}

export async function ensurePaperStorage(uploadsDir: string): Promise<void> {
  const config = getConfig();
  if (!config) {
    if (process.env.VERCEL) {
      throw new Error('Supabase URL, API key, and authorization JWT are required on Vercel.');
    }
    await fs.mkdir(uploadsDir, { recursive: true });
    return;
  }
  await ensureStorageBucket(config);
}

export async function createSignedPaperUpload(
  originalName: string,
  fileSize: number
): Promise<{ path: string; token: string; bucket: string }> {
  const config = getConfig();
  if (!config) throw new Error('Supabase Storage is not configured for signed uploads.');
  if (!Number.isInteger(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
    throw new Error('Paper file must be between 1 byte and 15 MB.');
  }
  await ensureStorageBucket(config);

  const key = createPaperStorageKey(originalName);
  const response = await fetch(
    `${config.url}/storage/v1/object/upload/sign/${encodeURIComponent(BUCKET)}/${objectPath(key)}`,
    {
      method: 'POST',
      headers: { ...authHeaders(config), 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not create a signed paper upload (${response.status}).`);
  }
  const result = (await response.json()) as { url?: string };
  if (!result.url) throw new Error('Supabase Storage returned no signed upload URL.');
  const signedUrl = new URL(`${config.url}/storage/v1${result.url}`);
  const token = signedUrl.searchParams.get('token');
  if (!token) throw new Error('Supabase Storage returned no upload token.');
  return { path: key, token, bucket: BUCKET };
}

export async function savePaperFile(
  key: string,
  buffer: Buffer,
  mimeType: string,
  uploadsDir: string,
  upsert = false
): Promise<void> {
  if (buffer.byteLength > MAX_FILE_SIZE) {
    throw new Error('Paper file exceeds the 15 MB upload limit.');
  }
  const config = getConfig();
  if (!config) {
    if (process.env.VERCEL) {
      throw new Error('Supabase Storage is not configured for this deployment.');
    }
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, path.basename(key)), buffer);
    return;
  }
  await ensureStorageBucket(config);

  const response = await fetch(
    `${config.url}/storage/v1/object/${encodeURIComponent(BUCKET)}/${objectPath(key)}`,
    {
      method: 'POST',
      headers: {
        ...authHeaders(config),
        'Content-Type': mimeType || 'application/octet-stream',
        'x-upsert': String(upsert),
      },
      body: Uint8Array.from(buffer),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not upload paper file to Supabase Storage (${response.status}).`);
  }
}

export async function readPaperFile(key: string, uploadsDir: string): Promise<Buffer> {
  const config = getConfig();
  if (!config) {
    if (process.env.VERCEL) {
      throw new Error('Supabase Storage is not configured for this deployment.');
    }
    return fs.readFile(path.join(uploadsDir, path.basename(key)));
  }

  const response = await fetch(
    `${config.url}/storage/v1/object/authenticated/${encodeURIComponent(BUCKET)}/${objectPath(key)}`,
    { headers: authHeaders(config) }
  );
  if (!response.ok) {
    throw new Error(`Could not read paper file from Supabase Storage (${response.status}).`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function deletePaperFile(key: string, uploadsDir: string): Promise<void> {
  const config = getConfig();
  if (!config) {
    if (process.env.VERCEL) {
      throw new Error('Supabase Storage is not configured for this deployment.');
    }
    try {
      await fs.unlink(path.join(uploadsDir, path.basename(key)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    return;
  }

  const response = await fetch(
    `${config.url}/storage/v1/object/${encodeURIComponent(BUCKET)}`,
    {
      method: 'DELETE',
      headers: { ...authHeaders(config), 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [key] }),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not delete paper file from Supabase Storage (${response.status}).`);
  }
}

export function createPaperStorageKey(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  return `paper_${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
}

export function isPaperStorageKey(key: string): boolean {
  return /^paper_\d+_[a-f0-9]{16}(?:\.[a-z0-9]+)?$/i.test(key);
}
