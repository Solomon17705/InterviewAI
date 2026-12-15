import { useState } from 'react';
import { Check, ExternalLink, Eye, EyeOff, Loader2, Lock, X } from 'lucide-react';
import { callLLM } from '@/services/llm/callLLM';
import { PROVIDERS } from '@/services/llm/providers';
import type { LlmConfig, Provider } from '@/types';

const PROVIDER_KEYS = Object.keys(PROVIDERS) as Provider[];

export const DEFAULT_CONFIG: LlmConfig = {
  provider: 'gemini',
  apiKey: '',
  model: PROVIDERS.gemini.defaultModel,
};

interface SettingsModalProps {
  open: boolean;
  config: LlmConfig;
  onSave: (config: LlmConfig) => void;
  onClose: () => void;
}

async function testKey(config: LlmConfig): Promise<void> {
  await callLLM(
    [
      { role: 'system', content: 'Reply with JSON only.' },
      { role: 'user', content: 'Reply with exactly: {"ok": true}' },
    ],
    config,
  );
}

export default function SettingsModal({ open, config, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState<LlmConfig>(config);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [testMessage, setTestMessage] = useState('');

  if (!open) return null;

  const providerInfo = PROVIDERS[draft.provider];

  const selectProvider = (p: Provider) => {
    setDraft((d) => ({ ...d, provider: p, model: PROVIDERS[p].defaultModel }));
    setTestResult('idle');
    setTestMessage('');
  };

  const handleTest = async () => {
    if (!draft.apiKey.trim()) {
      setTestResult('fail');
      setTestMessage('Paste your API key first.');
      return;
    }
    setTesting(true);
    setTestResult('idle');
    setTestMessage('');
    try {
      await testKey(draft);
      setTestResult('ok');
      setTestMessage('Key works — the model responded.');
    } catch (err) {
      setTestResult('fail');
      setTestMessage(err instanceof Error ? err.message : 'Test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    onSave({ ...draft, apiKey: draft.apiKey.trim() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="card relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 scrollbar-thin sm:p-8">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              AI settings
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Connect your own LLM provider for the interviewer.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <span className="label">Provider</span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PROVIDER_KEYS.map((p) => {
                const info = PROVIDERS[p];
                const active = draft.provider === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => selectProvider(p)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500 dark:bg-primary-950/40'
                        : 'border-slate-200 hover:border-primary-300 dark:border-slate-700 dark:hover:border-primary-700'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {info.name}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {info.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="api-key">
              {providerInfo.name} API key
            </label>
            <div className="relative">
              <input
                id="api-key"
                type={showKey ? 'text' : 'password'}
                className="input pr-10 font-mono"
                placeholder="Paste your key here"
                value={draft.apiKey}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, apiKey: e.target.value }));
                  setTestResult('idle');
                }}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                aria-label={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <a
              href={providerInfo.keyUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline dark:text-primary-400"
            >
              Get a {providerInfo.name} key <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div>
            <label className="label" htmlFor="model">
              Model
            </label>
            <input
              id="model"
              type="text"
              className="input font-mono text-xs"
              value={draft.model}
              onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
              spellCheck={false}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {providerInfo.models.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, model: m }))}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[11px] transition ${
                    draft.model === m
                      ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300'
                      : 'border-slate-200 text-slate-500 hover:border-primary-300 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
            <p>
              Your key stays in your browser. It is stored only in this browser's local storage and
              is sent only to the provider you selected — never to any other server.
            </p>
          </div>

          {testResult !== 'idle' && (
            <div
              className={`flex items-start gap-2 rounded-xl p-3 text-xs font-medium ${
                testResult === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
              }`}
              role="status"
            >
              {testResult === 'ok' ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <X className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              {testMessage}
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="btn-secondary"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {testing ? 'Testing…' : 'Test key'}
          </button>
          <button type="button" onClick={handleSave} className="btn-primary">
            Save settings
          </button>
        </div>
      </div>
    </div>
  );
}
