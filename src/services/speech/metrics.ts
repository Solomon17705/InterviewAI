import type { ChatTurn, SpeechMetrics, SpeechTimelineEntry } from '@/types';

const FILLER_WORDS = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'honestly'] as const;
const KNOWN_FILLERS = new Set<string>([...FILLER_WORDS, 'you know']);
const LONG_PAUSE_SECONDS = 3;

export function emptySpeechMetrics(): SpeechMetrics {
  return {
    measured: false,
    wordCount: 0,
    speechSeconds: 0,
    wpm: 0,
    fillerCount: 0,
    fillers: [],
    longPauses: 0,
    pauseSeconds: 0,
  };
}

/**
 * Derives speaking metrics from a voice-mode transcript. Recognition
 * timestamps only exist for candidate turns; pauses are gaps between the end
 * of one spoken answer and the start of the next above LONG_PAUSE_SECONDS.
 */
export function computeSpeechMetrics(
  transcript: ChatTurn[],
  timeline: SpeechTimelineEntry[],
  totalWords: number,
): SpeechMetrics {
  const candidateTurns = transcript.filter((t) => t.role === 'candidate');
  if (candidateTurns.length === 0) return emptySpeechMetrics();

  const wordCounts = new Map<string, number>();
  let fillerTotal = 0;

  for (const turn of candidateTurns) {
    const words = turn.text.toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      if (FILLER_WORDS.includes(word as (typeof FILLER_WORDS)[number])) {
        fillerTotal += 1;
        wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1);
        // count "you know" as one filler when the pair appears
        if (word === 'you' && words[i + 1] === 'know') {
          fillerTotal += 1;
          wordCounts.set('you know', (wordCounts.get('you know') ?? 0) + 1);
          i++;
        }
      } else if (word === 'you' && words[i + 1] === 'know') {
        fillerTotal += 1;
        wordCounts.set('you know', (wordCounts.get('you know') ?? 0) + 1);
        i++;
      }
    }
  }

  const speechSeconds = timeline
    .filter((e) => e.kind === 'speech')
    .reduce((sum, e) => sum + e.seconds, 0);
  const pauseSeconds = timeline
    .filter((e) => e.kind === 'pause')
    .reduce((sum, e) => sum + e.seconds, 0);
  const longPauses = timeline.filter((e) => e.kind === 'pause' && e.seconds >= LONG_PAUSE_SECONDS).length;

  const words = totalWords || candidateTurns.reduce((sum, t) => sum + t.text.split(/\s+/).filter(Boolean).length, 0);
  const wpm = speechSeconds > 0 ? Math.round((words / speechSeconds) * 60) : 0;

  const fillers = [...wordCounts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count);

  return {
    measured: true,
    wordCount: words,
    speechSeconds: Math.round(speechSeconds),
    wpm,
    fillerCount: fillerTotal,
    fillers,
    longPauses,
    pauseSeconds: Math.round(pauseSeconds),
  };
}

export function metricsToText(metrics: SpeechMetrics): string {
  if (!metrics.measured) return 'Voice mode was not used — no speech metrics.';
  const lines = [
    `Speech metrics (voice mode):`,
    `- Speaking time: ${Math.floor(metrics.speechSeconds / 60)}m ${metrics.speechSeconds % 60}s`,
    `- Words spoken: ${metrics.wordCount}`,
    `- Pace: ${metrics.wpm} words per minute`,
    `- Filler words: ${metrics.fillerCount}`,
  ];
  if (metrics.fillers.length > 0) {
    lines.push(`- Top fillers: ${metrics.fillers.slice(0, 5).map((f) => `${f.word} (${f.count})`).join(', ')}`);
  }
  lines.push(`- Long pauses (3s+): ${metrics.longPauses}`);
  return lines.join('\n');
}
