import type { LlmConfig } from '@/types';

const STORAGE_KEY = 'interviewai.settings.v1';

export interface StoredSettings {
  config: LlmConfig;
  theme: 'light' | 'dark';
}

export function loadSettings(): Partial<StoredSettings> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSettings(settings: Partial<StoredSettings>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // storage unavailable (private mode) — run without persistence
  }
}
