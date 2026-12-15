import { aggregateBodyLanguage, emptyBodyLanguageMetrics } from '@/services/bodylang/aggregate';
import type { BodyLanguageMetrics } from '@/types';
import type { FrameSignals } from '@/services/bodylang/signals';

export type { FrameSignals } from '@/services/bodylang/signals';
export { emptyBodyLanguageMetrics } from '@/services/bodylang/aggregate';

/**
 * Bridge used by App to turn collected frame signals into results-screen
 * metrics. Kept as a named wrapper so components stay decoupled from the
 * aggregation internals (sample cadence lives in the hook).
 */
export function finalizeBodyLanguage(
  signals: FrameSignals[],
  durationSeconds: number,
): BodyLanguageMetrics {
  if (signals.length === 0) return emptyBodyLanguageMetrics();
  return aggregateBodyLanguage(signals, 0.14, Math.max(durationSeconds, 1));
}
