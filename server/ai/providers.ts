import { GoogleGenAI } from '@google/genai';
import { getSetting, UPLOADS_DIR } from '../db.js';
import { readPaperFile } from '../storage.js';
import type { AIProviderType, StructuredAIFeedback } from '../types.js';
import { readPaperAsBase64 } from '../utils/paperExtractor.js';
import { generateOfflineDiagnostic } from './offlineDiagnostic.js';
import {
  buildAcademicPrompt,
  SYSTEM_INSTRUCTION,
  type FeedbackContext,
} from './promptBuilder.js';

export interface AIExecutionResult {
  provider_used: string;
  model_used: string;
  feedback: StructuredAIFeedback;
}

export function parseStructuredFeedback(rawText: string): StructuredAIFeedback {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice =
    firstBrace >= 0 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned;

  const parsed = JSON.parse(jsonSlice) as Partial<StructuredAIFeedback>;

  return {
    headline: String(parsed.headline || 'Class 10 Board Diagnostic Feedback'),
    performance_snapshot: String(parsed.performance_snapshot || ''),
    likely_weak_areas: Array.isArray(parsed.likely_weak_areas)
      ? parsed.likely_weak_areas.map(String)
      : [],
    question_type_or_paper_gaps: Array.isArray(parsed.question_type_or_paper_gaps)
      ? parsed.question_type_or_paper_gaps.map(String)
      : [],
    conceptual_gaps: Array.isArray(parsed.conceptual_gaps)
      ? parsed.conceptual_gaps.map(String)
      : [],
    board_readiness_steps: Array.isArray(parsed.board_readiness_steps)
      ? parsed.board_readiness_steps.map((step) => ({
          category: String(step?.category || 'Action Step'),
          action: String(step?.action || ''),
        }))
      : [],
    revision_schedule: String(parsed.revision_schedule || ''),
    strengths_and_encouragement: String(parsed.strengths_and_encouragement || ''),
  };
}

async function gatherAttachedMedia(ctx: FeedbackContext) {
  const mediaList: Array<{ data: string; mimeType: string; fileName: string }> = [];
  for (const paper of ctx.papers.slice(0, 2)) {
    if (!paper.file_path || !paper.file_mime) continue;
    const file = await readPaperFile(paper.file_path, UPLOADS_DIR);
    const media = await readPaperAsBase64(file, paper.file_mime);
    if (media) {
      mediaList.push({ ...media, fileName: paper.file_name });
    }
  }
  return mediaList;
}

async function runGeminiProvider(
  ctx: FeedbackContext,
  apiKey: string,
  model: string
): Promise<AIExecutionResult> {
  const prompt = buildAcademicPrompt(ctx);
  const mediaList = await gatherAttachedMedia(ctx);
  const client = new GoogleGenAI({ apiKey });

  type InputPart =
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mime_type: string }
    | { type: 'document'; data: string; mime_type: string };

  let input: string | InputPart[] = prompt;
  if (mediaList.length > 0) {
    const parts: InputPart[] = [{ type: 'text', text: prompt }];
    for (const m of mediaList) {
      if (m.mimeType.startsWith('image/')) {
        parts.push({ type: 'image', data: m.data, mime_type: m.mimeType });
      } else if (m.mimeType === 'application/pdf') {
        parts.push({ type: 'document', data: m.data, mime_type: 'application/pdf' });
      }
    }
    input = parts;
  }

  const interaction = await client.interactions.create({
    model: model || 'gemini-3.8-flash',
    system_instruction: SYSTEM_INSTRUCTION,
    input,
    store: false,
  });

  const text = interaction.output_text;
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return {
    provider_used: 'gemini',
    model_used: model || 'gemini-3.8-flash',
    feedback: parseStructuredFeedback(text),
  };
}

async function runOpenAICompatibleProvider(
  ctx: FeedbackContext,
  apiKey: string,
  baseUrl: string,
  model: string
): Promise<AIExecutionResult> {
  const prompt = buildAcademicPrompt(ctx);
  const mediaList = await gatherAttachedMedia(ctx);
  const imageMedia = mediaList.filter((m) => m.mimeType.startsWith('image/'));

  const userContent =
    imageMedia.length > 0
      ? [
          { type: 'text', text: prompt },
          ...imageMedia.map((m) => ({
            type: 'image_url',
            image_url: { url: `data:${m.mimeType};base64,${m.data}` },
          })),
        ]
      : prompt;

  const endpoint = `${(baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      temperature: 0.3,
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI-compatible API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('LLM API returned empty completion content.');
  }

  return {
    provider_used: 'openai_compatible',
    model_used: model || 'gpt-4o-mini',
    feedback: parseStructuredFeedback(content),
  };
}

export async function generateAcademicFeedback(
  ctx: FeedbackContext
): Promise<AIExecutionResult> {
  const provider = ((await getSetting('ai_provider')) as AIProviderType) || 'offline_heuristic';
  const model = (await getSetting('ai_model')) || 'gemini-3.8-flash';
  const apiKey = ((await getSetting('ai_api_key')) || '').trim();
  const baseUrl = ((await getSetting('ai_base_url')) || 'https://api.openai.com/v1').trim();

  if (provider === 'gemini') {
    if (!apiKey) {
      throw new Error(
        'Gemini API key is not configured. Add your key in Settings or switch to Built-in Diagnostic mode.'
      );
    }
    return runGeminiProvider(ctx, apiKey, model);
  }

  if (provider === 'openai_compatible') {
    if (!apiKey && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
      throw new Error(
        'API key is not configured for OpenAI-compatible provider. Add it in Settings or switch to Built-in Diagnostic mode.'
      );
    }
    return runOpenAICompatibleProvider(ctx, apiKey, baseUrl, model);
  }

  return {
    provider_used: 'offline_heuristic',
    model_used: 'class10-diagnostic-engine-v1',
    feedback: generateOfflineDiagnostic(ctx),
  };
}
