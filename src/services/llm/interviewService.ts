import { callLLM } from './callLLM';
import { buildInterviewerSystemPrompt, buildScorecardSystemPrompt } from './prompts';
import type {
  ChatTurn,
  InterviewSetup,
  InterviewerReply,
  Emotion,
  InterviewPhase,
  LlmConfig,
  Scorecard,
} from '@/types';

const VALID_EMOTIONS: Emotion[] = ['neutral', 'happy', 'curious', 'concerned', 'surprised'];
const VALID_PHASES: InterviewPhase[] = [
  'intro',
  'resume-deep-dive',
  'role-specific',
  'behavioral',
  'candidate-questions',
  'closing',
];

export class LlmServiceError extends Error {}

function extractJson(raw: string): unknown {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function getInterviewerReply(
  setup: InterviewSetup,
  history: ChatTurn[],
  config: LlmConfig,
): Promise<InterviewerReply> {
  const messages = [
    { role: 'system' as const, content: buildInterviewerSystemPrompt(setup) },
    ...history.map((t) => ({
      role: t.role === 'interviewer' ? ('assistant' as const) : ('user' as const),
      content: t.text,
    })),
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    let raw: string;
    try {
      raw = await callLLM(messages, config);
    } catch (err) {
      if (attempt === 0 && err instanceof Error && /rate limit/i.test(err.message)) {
        await sleep(2500);
        continue;
      }
      throw err;
    }

    const parsed = extractJson(raw) as {
      text?: unknown;
      emotion?: unknown;
      phase?: unknown;
    } | null;

    if (
      parsed &&
      typeof parsed.text === 'string' &&
      parsed.text.trim().length > 0 &&
      !parsed.text.includes('```')
    ) {
      const emotion = VALID_EMOTIONS.includes(parsed.emotion as Emotion)
        ? (parsed.emotion as Emotion)
        : 'neutral';
      const phase = VALID_PHASES.includes(parsed.phase as InterviewPhase)
        ? (parsed.phase as InterviewPhase)
        : history.length > 0
          ? (history[history.length - 1].phase ?? 'intro')
          : 'intro';
      return { text: parsed.text.trim(), emotion, phase };
    }

    if (attempt === 0) {
      messages.push(
        { role: 'assistant', content: raw },
        {
          role: 'user',
          content:
            'Your previous reply was not valid JSON per the required format. Respond again with ONLY the JSON object: {"text": "...", "emotion": "...", "phase": "..."}. No markdown.',
        },
      );
    }
  }

  throw new LlmServiceError(
    'The interviewer model kept returning malformed replies. Try a different model in Settings.',
  );
}

export async function getScorecard(
  setup: InterviewSetup,
  history: ChatTurn[],
  config: LlmConfig,
): Promise<Scorecard> {
  const transcript = history
    .map((t) => `${t.role === 'interviewer' ? 'INTERVIEWER' : 'CANDIDATE'}: ${t.text}`)
    .join('\n\n');

  const raw = await callLLM(
    [
      { role: 'system', content: buildScorecardSystemPrompt(setup) },
      { role: 'user', content: `Full interview transcript:\n\n${transcript}\n\nProduce the JSON scorecard now.` },
    ],
    config,
  );

  const parsed = extractJson(raw) as Record<string, unknown> | null;
  if (!parsed || typeof parsed.overallScore !== 'number') {
    throw new LlmServiceError(
      'Could not generate the scorecard from this transcript. Try again or use a stronger model.',
    );
  }

  const clamp = (v: unknown, fallback: number) =>
    typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : fallback;

  const rawQf = Array.isArray(parsed.questionFeedback) ? parsed.questionFeedback : [];
  const questionFeedback = rawQf.map((q) => {
    const item = (q ?? {}) as Record<string, unknown>;
    return {
      question: String(item.question ?? ''),
      answer: String(item.answer ?? ''),
      feedback: String(item.feedback ?? ''),
      score: clamp(item.score, 50),
      betterAnswer: String(item.betterAnswer ?? ''),
    };
  });

  const rawPlan = Array.isArray(parsed.improvementPlan) ? parsed.improvementPlan : [];
  const improvementPlan = rawPlan
    .map((p) => {
      const item = (p ?? {}) as Record<string, unknown>;
      return { area: String(item.area ?? ''), action: String(item.action ?? '') };
    })
    .filter((p) => p.area && p.action);

  const toList = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s.length > 0) : [];

  return {
    overallScore: clamp(parsed.overallScore, 50),
    communication: clamp(parsed.communication, 50),
    roleKnowledge: clamp(parsed.roleKnowledge, 50),
    answerStructure: clamp(parsed.answerStructure, 50),
    confidence: clamp(parsed.confidence, 50),
    jdRelevance: clamp(parsed.jdRelevance, 50),
    summary: String(parsed.summary ?? ''),
    strengths: toList(parsed.strengths),
    weaknesses: toList(parsed.weaknesses),
    questionFeedback,
    improvementPlan,
  };
}

export function scorecardToText(score: Scorecard, setup: InterviewSetup): string {
  const lines = [
    `InterviewAI — Mock Interview Report`,
    `Role: ${setup.targetRole || '—'} (${setup.experienceLevel}, ${setup.interviewType}, ${setup.difficulty})`,
    ``,
    `Overall score: ${score.overallScore}/100`,
    `Communication: ${score.communication}/100`,
    `Role knowledge: ${score.roleKnowledge}/100`,
    `Answer structure (STAR): ${score.answerStructure}/100`,
    `Confidence: ${score.confidence}/100`,
    `JD relevance: ${score.jdRelevance}/100`,
    ``,
    `Summary: ${score.summary}`,
    ``,
    `Strengths:`,
    ...score.strengths.map((s) => `- ${s}`),
    ``,
    `Areas to improve:`,
    ...score.weaknesses.map((s) => `- ${s}`),
    ``,
    `Per-question feedback:`,
  ];
  score.questionFeedback.forEach((q, i) => {
    lines.push(
      ``,
      `Q${i + 1} (${q.score}/100): ${q.question}`,
      `Your answer: ${q.answer}`,
      `Feedback: ${q.feedback}`,
      `Better answer: ${q.betterAnswer}`,
    );
  });
  lines.push(``, `Improvement plan:`);
  score.improvementPlan.forEach((p) => lines.push(`- ${p.area}: ${p.action}`));
  return lines.join('\n');
}
