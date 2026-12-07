import { Router } from 'express';
import {
  clearAllStudentAndTestData,
  getPublicSettings,
  resetAndReseedSampleData,
  setSetting,
} from '../db.js';
import type { AIProviderType } from '../types.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createSettingsRouter() {
  const router = Router();

  router.get('/', asyncHandler(async (_req, res) => {
    res.json({ settings: await getPublicSettings() });
  }));

  router.put('/', asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    if (typeof body.teacher_name === 'string' && body.teacher_name.trim()) {
      await setSetting('teacher_name', body.teacher_name.trim(), false);
    }
    if (typeof body.institution_name === 'string' && body.institution_name.trim()) {
      await setSetting('institution_name', body.institution_name.trim(), false);
    }
    if (
      body.ai_provider === 'gemini' ||
      body.ai_provider === 'openai_compatible' ||
      body.ai_provider === 'offline_heuristic'
    ) {
      await setSetting('ai_provider', body.ai_provider as AIProviderType, false);
    }
    if (typeof body.ai_model === 'string' && body.ai_model.trim()) {
      await setSetting('ai_model', body.ai_model.trim(), false);
    }
    if (typeof body.ai_base_url === 'string') {
      await setSetting('ai_base_url', body.ai_base_url.trim(), false);
    }
    if (typeof body.ai_api_key === 'string') {
      await setSetting('ai_api_key', body.ai_api_key.trim(), false);
    }
    if (body.clear_api_key === true) {
      await setSetting('ai_api_key', '', false);
    }
    if (body.low_score_threshold !== undefined) {
      const thresh = Number(body.low_score_threshold);
      if (Number.isFinite(thresh) && thresh >= 20 && thresh <= 95) {
        await setSetting('low_score_threshold', String(Math.round(thresh)), false);
      }
    }
    if (body.session_timeout_minutes !== undefined) {
      const mins = Number(body.session_timeout_minutes);
      if (Number.isFinite(mins) && mins >= 5 && mins <= 43200) {
        await setSetting('session_timeout_minutes', String(Math.round(mins)), false);
      }
    }

    // Persist once at the end
    await setSetting('settings_updated_at', new Date().toISOString(), true);
    res.json({ settings: await getPublicSettings() });
  }));

  router.post('/reset-data', asyncHandler(async (_req, res) => {
    await clearAllStudentAndTestData();
    res.json({ ok: true, settings: await getPublicSettings() });
  }));

  router.post('/reseed-sample', asyncHandler(async (_req, res) => {
    await resetAndReseedSampleData();
    res.json({ ok: true, settings: await getPublicSettings() });
  }));

  return router;
}
