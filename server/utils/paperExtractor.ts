import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export async function extractPaperText(filePath: string, mimeType: string): Promise<string> {
  try {
    const buffer = await fs.readFile(filePath);
    if (mimeType === 'application/pdf' || filePath.toLowerCase().endsWith('.pdf')) {
      // Import internal parser directly to avoid pdf-parse index.js debug-file side effect
      const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
        dataBuffer: Buffer
      ) => Promise<{ text: string }>;
      const parsed = await pdfParse(buffer);
      return (parsed.text || '').trim().slice(0, 18000);
    }

    if (
      mimeType.startsWith('text/') ||
      /\.(txt|md|csv)$/i.test(path.basename(filePath))
    ) {
      return buffer.toString('utf8').trim().slice(0, 18000);
    }

    return '';
  } catch (err) {
    console.warn('Paper text extraction failed:', err);
    return '';
  }
}

export async function readPaperAsBase64(
  filePath: string,
  mimeType: string
): Promise<{ data: string; mimeType: string } | null> {
  try {
    if (!filePath) return null;
    const isSupportedMedia =
      mimeType.startsWith('image/') || mimeType === 'application/pdf';
    if (!isSupportedMedia) return null;

    const buffer = await fs.readFile(filePath);
    // Keep inline payload reasonable (< 8 MB)
    if (buffer.byteLength > 8 * 1024 * 1024) return null;
    return {
      data: buffer.toString('base64'),
      mimeType,
    };
  } catch {
    return null;
  }
}
