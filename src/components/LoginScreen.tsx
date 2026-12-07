import React, { useState } from 'react';
import { Lock, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react';
import { api } from '../api/client';

interface LoginScreenProps {
  onUnlocked: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onUnlocked }) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.login(pin);
      setPin('');
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">BoardTrack — Teacher Desk</h1>
              <p className="text-xs text-slate-300">
                Private Class 10 Board Hostel Assessment &amp; AI Feedback Portal
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3">
            <Lock className="h-4 w-4 text-slate-600 mt-0.5 shrink-0" />
            <p className="text-xs text-slate-700 leading-relaxed">
              Student marks, test papers, and HOD reports are locked behind single-teacher access.
              Enter your teacher PIN or passkey to continue.
            </p>
          </div>

          <div>
            <label htmlFor="teacher-pin" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Teacher PIN / Passkey
            </label>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="teacher-pin"
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter PIN or passkey"
                autoFocus
                autoComplete="current-password"
                className="w-full pl-10 pr-11 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => setShowPin((s) => !s)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {loading ? 'Verifying...' : 'Unlock Teacher Desk'}
          </button>

          <div className="pt-2 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={() => setShowHint((s) => !s)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer"
            >
              {showHint ? 'Hide first-run setup info' : 'First-time setup? View default PIN'}
            </button>
            {showHint && (
              <p className="mt-2 text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                Initial default PIN is <code className="font-bold text-slate-900">202610</code>{' '}
                (configurable via <code className="text-slate-800">.env</code> or inside{' '}
                <strong>Privacy &amp; Settings</strong> after login).
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
