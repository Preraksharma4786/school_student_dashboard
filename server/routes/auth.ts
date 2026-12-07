import crypto from 'node:crypto';
import { Router } from 'express';
import { getSetting, setSetting } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createSessionToken,
  hashSecret,
  SESSION_COOKIE_NAME,
  verifySecret,
  verifySessionToken,
} from '../utils/auth.js';

export function createAuthRouter(requireAuth: ReturnType<typeof import('express').Router> extends never ? never : import('express').RequestHandler) {
  const router = Router();

  router.get('/status', asyncHandler(async (req, res) => {
    const secret = (await getSetting('session_secret')) || '';
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const authenticated = verifySessionToken(token, secret);
    if (!authenticated) {
      res.json({ authenticated: false });
      return;
    }
    const defaultPinHash = (await getSetting('pin_hash')) || '';
    const isUsingDefaultPin = verifySecret(
      process.env.TEACHER_DEFAULT_PIN?.trim() || '202610',
      defaultPinHash
    );
    res.json({
      authenticated: true,
      teacher_name: (await getSetting('teacher_name')) || 'Class 10 Hostel Mentor',
      institution_name: (await getSetting('institution_name')) || 'Class 10 Board Hostel Wing',
      using_default_pin: isUsingDefaultPin,
    });
  }));

  router.post('/login', asyncHandler(async (req, res) => {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!pin) {
      res.status(400).json({ error: 'Please enter your teacher PIN or passkey.' });
      return;
    }

    const storedHash = (await getSetting('pin_hash')) || '';
    if (!verifySecret(pin, storedHash)) {
      res.status(401).json({ error: 'Incorrect PIN or passkey.' });
      return;
    }

    const secret = (await getSetting('session_secret')) || '';
    const ttlMinutes = Number((await getSetting('session_timeout_minutes')) || '480');
    const token = createSessionToken(secret, ttlMinutes);

    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: (ttlMinutes > 0 ? ttlMinutes : 60 * 24 * 7) * 60 * 1000,
    });

    res.json({ ok: true });
  }));

  router.post('/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  router.post('/change-pin', requireAuth, asyncHandler(async (req, res) => {
    const currentPin =
      typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';

    if (!currentPin || !newPin) {
      res.status(400).json({ error: 'Current PIN and new PIN/passkey are required.' });
      return;
    }
    if (newPin.length < 4 || newPin.length > 64) {
      res.status(400).json({ error: 'New PIN/passkey must be between 4 and 64 characters.' });
      return;
    }

    const storedHash = (await getSetting('pin_hash')) || '';
    if (!verifySecret(currentPin, storedHash)) {
      res.status(401).json({ error: 'Current PIN/passkey is incorrect.' });
      return;
    }

    const newSecret = crypto.randomBytes(32).toString('hex');
    await setSetting('pin_hash', hashSecret(newPin), false);
    await setSetting('session_secret', newSecret, true);

    const ttlMinutes = Number((await getSetting('session_timeout_minutes')) || '480');
    const token = createSessionToken(newSecret, ttlMinutes);
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: (ttlMinutes > 0 ? ttlMinutes : 60 * 24 * 7) * 60 * 1000,
    });

    res.json({ ok: true });
  }));

  return router;
}
