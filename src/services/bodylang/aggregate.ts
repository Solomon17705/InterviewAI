import type { BodyLanguageMetrics } from '@/types';
import type { FrameSignals } from './signals';

export interface AggregateOptions {
  /** typical ratio used when the user never sat still at start */
  defaultFaceToShoulderRatio: number;
}

export function emptyBodyLanguageMetrics(): BodyLanguageMetrics {
  return {
    enabled: false,
    eyeContactPercent: 0,
    postureScore: 0,
    expressiveness: 0,
    nervousSignals: { fidgetSeconds: 0, blinkRatePerMin: 0, browTensionPercent: 0 },
    eyeContactTimeline: [],
    tips: [],
  };
}

const EYE_CONTACT_GOOD = 0.55;
const FIDGET_THRESHOLD = 0.25;
const BLINKS_PER_MIN_NORMAL = 17;
const POSTURE_TILT_TOLERANCE = 0.14;

/**
 * Aggregates frame signals sampled across the whole interview into the
 * results-screen metrics, plus 3-5 heuristic coaching tips.
 */
export function aggregateBodyLanguage(
  signals: FrameSignals[],
  sampleIntervalSeconds: number,
  durationSeconds: number,
): BodyLanguageMetrics {
  if (signals.length === 0) return emptyBodyLanguageMetrics();

  const faceFrames = signals.filter((s) => s.faceFound);
  const poseFrames = signals.filter((s) => s.poseFound);

  const eyeContactPercent =
    faceFrames.length > 0
      ? Math.round(
          (faceFrames.filter((s) => s.eyeContact >= EYE_CONTACT_GOOD).length / faceFrames.length) * 100,
        )
      : 0;

  // Blink rate: count rising edges of the blink signal
  let blinks = 0;
  for (let i = 1; i < signals.length; i++) {
    if (signals[i].blink && !signals[i - 1].blink) blinks++;
  }
  const minutes = Math.max(durationSeconds / 60, 1 / 60);
  const blinkRatePerMin = Math.round(blinks / minutes);

  // Fidgeting: proportion of frames with strong head movement
  const fidgetFraction =
    faceFrames.length > 0
      ? faceFrames.filter((s) => s.headMovement >= FIDGET_THRESHOLD).length / faceFrames.length
      : 0;
  const fidgetSeconds = Math.round(fidgetFraction * durationSeconds);

  const browTensionPercent = Math.round(
    (faceFrames.reduce((sum, s) => sum + s.browTension, 0) / Math.max(faceFrames.length, 1)) * 100,
  );

  // Expressiveness: smile variety + reasonable animation
  const avgSmile = faceFrames.reduce((sum, s) => sum + s.smile, 0) / Math.max(faceFrames.length, 1);
  const smileVariance =
    faceFrames.length > 1
      ? faceFrames.reduce((sum, s) => sum + (s.smile - avgSmile) ** 2, 0) / faceFrames.length
      : 0;
  const expressiveness = Math.round(
    Math.min(100, (avgSmile * 60 + Math.sqrt(smileVariance) * 200) * 1.2),
  );

  // Posture score: tilt, slouch, distance all penalize; 100 = ideal
  let postureScore = 100;
  if (poseFrames.length > 0) {
    const avgTilt =
      poseFrames.reduce((sum, s) => sum + Math.abs(s.shoulderTilt), 0) / poseFrames.length;
    const avgSlouch = poseFrames.reduce((sum, s) => sum + s.slouch, 0) / poseFrames.length;
    const avgDistance = poseFrames.reduce((sum, s) => sum + s.distance, 0) / poseFrames.length;
    postureScore = Math.round(
      Math.max(
        0,
        100 -
          (avgTilt / POSTURE_TILT_TOLERANCE) * 20 -
          avgSlouch * 25 -
          Math.abs(avgDistance - 1) * 40,
      ),
    );
  }

  // Timeline: 20 buckets of average eye contact
  const buckets = 20;
  const eyeContactTimeline: number[] = [];
  const bucketSize = Math.max(Math.floor(signals.length / buckets), 1);
  for (let b = 0; b < buckets; b++) {
    const slice = signals.slice(b * bucketSize, (b + 1) * bucketSize);
    if (slice.length === 0) break;
    const faceSlice = slice.filter((s) => s.faceFound);
    eyeContactTimeline.push(
      faceSlice.length > 0
        ? Math.round(
            (faceSlice.reduce((sum, s) => sum + s.eyeContact, 0) / faceSlice.length) * 100,
          )
        : -1, // -1 = not visible
    );
  }

  const nervousFrames = signals.filter(
    (s) => s.headMovement >= FIDGET_THRESHOLD || s.browTension > 0.5,
  ).length;
  const nervousPercent = Math.round((nervousFrames / signals.length) * 100);

  return {
    enabled: true,
    eyeContactPercent,
    postureScore,
    expressiveness,
    nervousSignals: { fidgetSeconds, blinkRatePerMin, browTensionPercent },
    eyeContactTimeline,
    tips: buildTips({
      eyeContactPercent,
      postureScore,
      expressiveness,
      blinkRatePerMin,
      fidgetSeconds,
      browTensionPercent,
      nervousPercent,
      hasPose: poseFrames.length > 0,
    }),
  };
}

function buildTips(m: {
  eyeContactPercent: number;
  postureScore: number;
  expressiveness: number;
  blinkRatePerMin: number;
  fidgetSeconds: number;
  browTensionPercent: number;
  nervousPercent: number;
  hasPose: boolean;
}): string[] {
  const tips: string[] = [];
  if (m.eyeContactPercent < 50) {
    tips.push(
      'You looked away from the camera for most of the interview. When practicing, aim to keep your eyes near the lens for the majority of each answer — it reads as confidence on a video call.',
    );
  } else {
    tips.push('Your eye contact was strong. Keep anchoring your gaze near the camera when answering.');
  }
  if (m.hasPose && m.postureScore < 60) {
    tips.push(
      'Posture drifted during the interview. Sit with both shoulders level and your back supported; a straight but relaxed spine projects engagement.',
    );
  }
  if (m.fidgetSeconds > 20 || m.nervousPercent > 40) {
    tips.push(
      'You fidgeted or moved your head frequently. Resting your hands and slowing small movements helps you appear calmer under pressure.',
    );
  }
  if (m.blinkRatePerMin > BLINKS_PER_MIN_NORMAL * 1.6 || m.browTensionPercent > 45) {
    tips.push(
      'Elevated blink rate or brow tension can signal stress. Try a slow breath before each answer and consciously relax your forehead.',
    );
  }
  if (m.expressiveness < 35) {
    tips.push(
      'Your facial expression stayed flat. Let small natural smiles in — warmth makes technical competence more persuasive.',
    );
  }
  return tips.slice(0, 5);
}
