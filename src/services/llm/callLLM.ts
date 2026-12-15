import type { LlmConfig, LlmMessage } from '@/types';

export class LlmError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'LlmError';
    this.status = status;
  }
}

function friendlyError(status: number, body: string): never {
  if (status === 401 || status === 403) {
    throw new LlmError(
      'That API key was rejected. Double-check the key and make sure it belongs to the selected provider.',
      status,
    );
  }
  if (status === 429) {
    throw new LlmError(
      'Rate limit reached. Wait a few seconds and try again, or switch to another provider.',
      status,
    );
  }
  if (status === 404) {
    throw new LlmError(
      'That model was not found on this provider. Try one of the suggested model names.',
      status,
    );
  }
  throw new LlmError(
    `The provider returned an error (${status}). ${body.slice(0, 160)}`.trim(),
    status,
  );
}

async function callGemini(config: LlmConfig, messages: LlmMessage[]): Promise<string> {
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      config.model,
    )}:generateContent?key=${encodeURIComponent(config.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        generationConfig: {
          temperature: 0.8,
          responseMimeType: 'application/json',
        },
      }),
    },
  );

  if (!res.ok) friendlyError(res.status, await res.text());

  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? '')
    .join('');
  if (!text) throw new LlmError('The model returned an empty response. Try again.');
  return text;
}

async function callOpenAiCompatible(
  url: string,
  config: LlmConfig,
  messages: LlmMessage[],
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.8,
      messages,
      response_format: { type: 'json_object' },
    }),
  });

  if (!res.ok) friendlyError(res.status, await res.text());

  const data = await res.json();
  const text: string | undefined = data?.choices?.[0]?.message?.content;
  if (!text) throw new LlmError('The model returned an empty response. Try again.');
  return text;
}

async function callGroq(config: LlmConfig, messages: LlmMessage[]): Promise<string> {
  return callOpenAiCompatible('https://api.groq.com/openai/v1/chat/completions', config, messages);
}

async function callOpenRouter(config: LlmConfig, messages: LlmMessage[]): Promise<string> {
  return callOpenAiCompatible('https://openrouter.ai/api/v1/chat/completions', config, messages, {
    'X-Title': 'InterviewAI',
  });
}

export async function callLLM(messages: LlmMessage[], config: LlmConfig): Promise<string> {
  if (!config.apiKey) throw new LlmError('No API key set. Add one in Settings first.');
  try {
    switch (config.provider) {
      case 'gemini':
        return await callGemini(config, messages);
      case 'groq':
        return await callGroq(config, messages);
      case 'openrouter':
        return await callOpenRouter(config, messages);
      default:
        throw new LlmError('Unknown provider selected.');
    }
  } catch (err) {
    if (err instanceof LlmError) throw err;
    if (err instanceof TypeError) {
      throw new LlmError(
        'Network error reaching the provider. Check your connection and try again.',
      );
    }
    throw new LlmError('Something went wrong talking to the provider. Please try again.');
  }
}
