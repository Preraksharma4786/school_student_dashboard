import React, { useState } from 'react';
import {
  ShieldCheck,
  Cpu,
  KeyRound,
  RotateCcw,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client';
import type { AIProviderType, TeacherSettings } from '../types';

interface SettingsTabProps {
  settings: TeacherSettings;
  onRefresh: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ settings, onRefresh }) => {
  const [teacherName, setTeacherName] = useState(settings.teacher_name);
  const [institutionName, setInstitutionName] = useState(settings.institution_name);
  const [aiProvider, setAiProvider] = useState<AIProviderType>(settings.ai_provider);
  const [aiModel, setAiModel] = useState(settings.ai_model);
  const [aiBaseUrl, setAiBaseUrl] = useState(settings.ai_base_url);
  const [aiApiKey, setAiApiKey] = useState('');
  const [lowThreshold, setLowThreshold] = useState(settings.low_score_threshold);
  const [sessionTimeout, setSessionTimeout] = useState(settings.session_timeout_minutes);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsErr, setSettingsErr] = useState('');

  // PIN change state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsErr('');
    setSettingsMsg('');
    setSavingSettings(true);
    try {
      const payload: Record<string, unknown> = {
        teacher_name: teacherName,
        institution_name: institutionName,
        ai_provider: aiProvider,
        ai_model: aiModel,
        ai_base_url: aiBaseUrl,
        low_score_threshold: lowThreshold,
        session_timeout_minutes: sessionTimeout,
      };
      if (aiApiKey.trim()) {
        payload.ai_api_key = aiApiKey.trim();
      }
      await api.updateSettings(payload);
      setAiApiKey('');
      setSettingsMsg('Settings saved successfully.');
      onRefresh();
    } catch (err) {
      setSettingsErr(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleClearApiKey = async () => {
    await api.updateSettings({ clear_api_key: true });
    setSettingsMsg('Stored API key removed.');
    onRefresh();
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinErr('');
    setPinMsg('');
    if (newPin !== confirmPin) {
      setPinErr('New PIN and confirmation do not match.');
      return;
    }
    setSavingPin(true);
    try {
      await api.changePin(currentPin, newPin);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg('Teacher PIN / passkey updated successfully.');
      onRefresh();
    } catch (err) {
      setPinErr(err instanceof Error ? err.message : 'Failed to update PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleResetData = async () => {
    if (
      !window.confirm(
        'Clear all students, tests, test papers, and AI feedback? Subjects and your PIN will be kept.'
      )
    ) {
      return;
    }
    await api.resetData();
    onRefresh();
  };

  const handleReseedSample = async () => {
    if (
      !window.confirm(
        'Replace current students/tests with the initial Class 10 hostel sample dataset?'
      )
    ) {
      return;
    }
    await api.reseedSample();
    onRefresh();
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* AI & Hostel Configuration */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <Cpu className="h-4 w-4 text-blue-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Hostel Profile, Alerts &amp; Modular AI Provider
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Teacher Name</label>
            <input
              type="text"
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hostel / Wing / School Name
            </label>
            <input
              type="text"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Low-Score Alert Threshold (%)
            </label>
            <input
              type="number"
              min={20}
              max={95}
              value={lowThreshold}
              onChange={(e) => setLowThreshold(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Auto-Lock Session Timeout
            </label>
            <select
              value={sessionTimeout}
              onChange={(e) => setSessionTimeout(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value={30}>30 minutes</option>
              <option value={120}>2 hours</option>
              <option value={480}>8 hours (Full day)</option>
              <option value={10080}>7 days</option>
            </select>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">AI Provider Mode</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ['offline_heuristic', 'Built-in Diagnostic', 'Zero API key needed, works offline'],
                  ['gemini', 'Google Gemini API', 'Multimodal PDF & image paper support'],
                  ['openai_compatible', 'OpenAI / Local LLM', 'OpenAI, Groq, OpenRouter, Ollama'],
                ] as const
              ).map(([val, title, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setAiProvider(val);
                    if (val === 'gemini' && !aiModel.startsWith('gemini')) {
                      setAiModel('gemini-3.8-flash');
                    } else if (val === 'openai_compatible' && aiModel.startsWith('gemini')) {
                      setAiModel('gpt-4o-mini');
                    }
                  }}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    aiProvider === val
                      ? 'bg-white border-blue-700 ring-2 ring-blue-600/20'
                      : 'bg-white/60 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">{title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          {aiProvider !== 'offline_heuristic' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Model Name</label>
                <input
                  type="text"
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  placeholder={aiProvider === 'gemini' ? 'gemini-3.8-flash' : 'gpt-4o-mini'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  API Key {settings.has_api_key ? '(Currently Saved)' : ''}
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    placeholder={
                      settings.has_api_key
                        ? 'Leave blank to keep existing key'
                        : 'Paste your API key'
                    }
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-mono"
                  />
                  {settings.has_api_key && (
                    <button
                      type="button"
                      onClick={handleClearApiKey}
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {aiProvider === 'openai_compatible' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    API Base URL
                  </label>
                  <input
                    type="text"
                    value={aiBaseUrl}
                    onChange={(e) => setAiBaseUrl(e.target.value)}
                    placeholder="https://api.openai.com/v1 or http://localhost:11434/v1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-mono"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {settingsErr && <p className="text-xs font-medium text-red-700">{settingsErr}</p>}
        {settingsMsg && (
          <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> {settingsMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Teacher PIN / Passkey Change */}
      <form
        onSubmit={handleChangePin}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Privacy Lock — Change Teacher PIN / Passkey
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current PIN / Passkey
            </label>
            <input
              type="password"
              required
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New PIN / Passkey (4+ chars)
            </label>
            <input
              type="password"
              required
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New PIN / Passkey
            </label>
            <input
              type="password"
              required
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        {pinErr && <p className="text-xs font-medium text-red-700">{pinErr}</p>}
        {pinMsg && (
          <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> {pinMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {savingPin ? 'Updating...' : 'Update PIN / Passkey'}
          </button>
        </div>
      </form>

      {/* Data Management (Sample Reset) */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Data Reset &amp; Sample Batch Controls</h2>
        <p className="text-xs text-slate-600">
          Clear sample Class 10 hostel records before entering your real students, or restore the
          sample dataset anytime for testing.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={handleResetData}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear All Students &amp; Tests (Start Clean)
          </button>
          <button
            type="button"
            onClick={handleReseedSample}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Load / Restore Sample Class 10 Data
          </button>
        </div>
      </div>
    </div>
  );
};
