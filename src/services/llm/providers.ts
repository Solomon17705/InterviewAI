import type { Provider } from '@/types';

export interface ProviderInfo {
  id: Provider;
  name: string;
  description: string;
  keyUrl: string;
  defaultModel: string;
  models: string[];
}

export const PROVIDERS: Record<Provider, ProviderInfo> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    description: 'Generous free tier via Google AI Studio.',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    defaultModel: 'gemini-2.0-flash',
    models: ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash'],
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    description: 'Extremely fast open models with a free tier.',
    keyUrl: 'https://console.groq.com/keys',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    description: 'One key for many models, including free ones.',
    keyUrl: 'https://openrouter.ai/keys',
    defaultModel: 'google/gemini-2.0-flash-exp:free',
    models: [
      'google/gemini-2.0-flash-exp:free',
      'meta-llama/llama-3.3-70b-instruct',
      'anthropic/claude-3.5-haiku',
    ],
  },
};
