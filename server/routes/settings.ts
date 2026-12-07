import { Router } from 'express';
import {
  clearAllStudentAndTestData,
  getPublicSettings,
  resetAndReseedSampleData,
  setSetting,
} from '../db.js';
import type { AIProviderType } from '../types.js';

export function createSettingsRouter() {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ settings: getPublicSettings() });
  });

  router.put('/', (req, res) => {
    const body = req.body ?? {};
    if (typeof body.teacher_name === 'string' && body.teacher_name.trim()) {
      setSetting('teacher_name', body.teacher_name.trim(), false);
    }
    if (typeof body.institution_name === 'string' && body.institution_name.trim()) {
      setSetting('institution_name', body.institution_name.trim(), false);
    }
    if (
      body.ai_provider === 'gemini' ||
      body.ai_provider === 'openai_compatible' ||
      body.ai_provider === 'offline_heuristic'
    ) {
      setSetting('ai_provider', body.ai_provider as AIProviderType, false);
    }
    if (typeof body.ai_model === 'string' && body.ai_model.trim()) {
      setSetting('ai_model', body.ai_model.trim(), false);
    }
    if (typeof body.ai_base_url === 'string') {
      setSetting('ai_base_url', body.ai_base_url.trim(), false);
    }
    if (typeof body.ai_api_key === 'string') {
      setSetting('ai_api_key', body.ai_api_key.trim(), false);
    }
    if (body.clear_api_key === true) {
      setSetting('ai_api_key', '', false);
    }
    if (body.low_score_threshold !== undefined) {
      const thresh = Number(body.low_score_threshold);
      if (Number.isFinite(thresh) && thresh >= 20 && thresh <= 95) {
        setSetting('low_score_threshold', String(Math.round(thresh)), false);
      }
    }
    if (body.session_timeout_minutes !== undefined) {
      const mins = Number(body.session_timeout_minutes);
      if (Number.isFinite(mins) && mins >= 5 && mins <= 43200) {
        setSetting('session_timeout_minutes', String(Math.round(mins)), false);
      }
    }

    // Persist once at the end
    setSetting('settings_updated_at', new Date().toISOString(), true);
    res.json({ settings: getPublicSettings() });
  });

  router.post('/reset-data', (_req, res) => {
    clearAllStudentAndTestData();
    res.json({ ok: true, settings: getPublicSettings() });
  });

  router.post('/reseed-sample', (_req, res) => {
    resetAndReseedSampleData();
    res.json({ ok: true, settings: getPublicSettings() });
  });

  return router;
}
