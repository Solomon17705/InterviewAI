import type { FaceLandmarkerResult, PoseLandmarkerResult } from '@mediapipe/tasks-vision';

export interface FrameSignals {
  /** 0..1 — eyes on camera (iris centered + head facing forward) */
  eyeContact: number;
  /** head yaw in radians, + = turned right */
  yaw: number;
  /** head pitch in radians, + = tilted up */
  pitch: number;
  /** absolute head turn rate indicator: 0..1 (0 = still) */
  headMovement: number;
  /** blinks detected in this frame vs previous */
  blink: boolean;
  /** 0..1 smile intensity */
  smile: number;
  /** 0..1 brow raise/tension */
  browTension: number;
  /** shoulder tilt in radians */
  shoulderTilt: number;
  /** 0..1 slouch amount (head forward of hips) */
  slouch: number;
  /** distance factor vs calibration (0.5 = too close, 1 = good, 1.5 = far) */
  distance: number;
  /** face detected in frame */
  faceFound: boolean;
  /** pose detected in frame */
  poseFound: boolean;
}

const BLENDSHAPE = {
  smileLeft: 'mouthSmileLeft',
  smileRight: 'mouthSmileRight',
  browInner: 'browInnerUp',
  browLeft: 'browOuterUpLeft',
  browRight: 'browOuterUpRight',
  eyeBlinkLeft: 'eyeBlinkLeft',
  eyeBlinkRight: 'eyeBlinkRight',
  eyeLookInLeft: 'eyeLookInLeft',
  eyeLookOutLeft: 'eyeLookOutLeft',
  eyeLookInRight: 'eyeLookInRight',
  eyeLookOutRight: 'eyeLookOutRight',
  eyeLookUpLeft: 'eyeLookUpLeft',
  eyeLookDownLeft: 'eyeLookDownLeft',
  eyeLookUpRight: 'eyeLookUpRight',
  eyeLookDownRight: 'eyeLookDownRight',
} as const;

function blend(categories: { categoryName?: string; score: number }[] | undefined, name: string): number {
  return categories?.find((c) => c.categoryName === name)?.score ?? 0;
}

/** Normalized landmark getter over the 478-point face mesh. */
function facePt(points: { x: number; y: number }[], index: number): { x: number; y: number } {
  const p = points[index] ?? { x: 0, y: 0 };
  return { x: p.x, y: p.y };
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Landmark indices (MediaPipe FaceMesh, 478 points incl. iris)
const IDX = {
  noseTip: 1,
  chin: 152,
  forehead: 10,
  leftCheek: 234,
  rightCheek: 454,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  rightEyeInner: 362,
  rightEyeOuter: 263,
  leftIris: 468,
  rightIris: 473,
} as const;

export function extractFaceSignals(result: FaceLandmarkerResult, prev?: FrameSignals): FrameSignals | null {
  const face = result.faceLandmarks?.[0];
  if (!face || face.length < 478) return null;

  const bs = result.faceBlendshapes?.[0]?.categories;

  // Eye contact: iris centered between eye corners + modest head rotation
  const lOuter = facePt(face, IDX.leftEyeOuter);
  const lInner = facePt(face, IDX.leftEyeInner);
  const rInner = facePt(face, IDX.rightEyeInner);
  const rOuter = facePt(face, IDX.rightEyeOuter);
  const lIris = facePt(face, IDX.leftIris);
  const rIris = facePt(face, IDX.rightIris);

  const lRatio = dist(lIris, lOuter) / Math.max(dist(lOuter, lInner), 1e-6); // 0 outer, 1 inner
  const rRatio = dist(rIris, rOuter) / Math.max(dist(rInner, rOuter), 1e-6);
  const irisCentered = 1 - Math.min(Math.abs(lRatio - 0.5) + Math.abs(rRatio - 0.5), 1) * 2;

  // Head yaw from face width asymmetry relative to nose position
  const faceWidth = dist(facePt(face, IDX.leftCheek), facePt(face, IDX.rightCheek));
  const noseToRight = dist(facePt(face, IDX.noseTip), facePt(face, IDX.rightCheek));
  const yaw = Math.asin(Math.min(Math.max((noseToRight / Math.max(faceWidth, 1e-6)) * 2 - 1, -1), 1));

  // Head pitch from vertical nose position within face height
  const faceHeight = dist(facePt(face, IDX.forehead), facePt(face, IDX.chin));
  const noseToChin = dist(facePt(face, IDX.noseTip), facePt(face, IDX.chin));
  const pitch = Math.asin(Math.min(Math.max((noseToChin / Math.max(faceHeight, 1e-6)) * 2 - 1, -1), 1));

  const facingForward = Math.max(0, 1 - (Math.abs(yaw) + Math.abs(pitch)) / 0.55);
  const gazeForward = Math.max(
    0,
    1 -
      (Math.max(
        blend(bs, BLENDSHAPE.eyeLookOutLeft),
        blend(bs, BLENDSHAPE.eyeLookInLeft),
      ) +
        Math.max(
          blend(bs, BLENDSHAPE.eyeLookOutRight),
          blend(bs, BLENDSHAPE.eyeLookInRight),
        )) /
        1.2,
  );
  const gazeUp = (blend(bs, BLENDSHAPE.eyeLookUpLeft) + blend(bs, BLENDSHAPE.eyeLookUpRight)) / 2;
  const gazeDown = (blend(bs, BLENDSHAPE.eyeLookDownLeft) + blend(bs, BLENDSHAPE.eyeLookDownRight)) / 2;
  const gazeVertical = Math.max(0, 1 - (gazeUp + gazeDown) / 1.2);

  const eyeContact = Math.max(0, Math.min(1, irisCentered * 0.25 + gazeForward * 0.4 + gazeVertical * 0.1 + facingForward * 0.25));

  // Blink: both-eye blendshapes above threshold (edges counted in the aggregator)
  const blink =
    blend(bs, BLENDSHAPE.eyeBlinkLeft) > 0.5 && blend(bs, BLENDSHAPE.eyeBlinkRight) > 0.5;

  const smile = (blend(bs, BLENDSHAPE.smileLeft) + blend(bs, BLENDSHAPE.smileRight)) / 2;
  const browTension =
    (blend(bs, BLENDSHAPE.browInner) + blend(bs, BLENDSHAPE.browLeft) + blend(bs, BLENDSHAPE.browRight)) / 3;

  return {
    eyeContact,
    yaw,
    pitch,
    headMovement: Math.min(1, (Math.abs(yaw - (prev?.yaw ?? yaw)) + Math.abs(pitch - (prev?.pitch ?? pitch))) * 10),
    blink,
    smile,
    browTension,
    shoulderTilt: prev?.shoulderTilt ?? 0,
    slouch: prev?.slouch ?? 0,
    distance: 1,
    faceFound: true,
    poseFound: prev?.poseFound ?? false,
  };
}

export function applyPoseSignals(
  result: PoseLandmarkerResult,
  signals: FrameSignals | null,
  calibration?: { faceToShoulderRatio: number },
): FrameSignals | null {
  const pose = result.landmarks?.[0];
  if (!pose || !signals) return signals;
  const lm = (i: number) => pose[i] ?? { x: 0, y: 0, z: 0, visibility: 0 };
  const lShoulder = lm(11);
  const rShoulder = lm(12);
  const nose = lm(0);
  const lHip = lm(23);
  const rHip = lm(24);

  if (lShoulder.visibility < 0.5 || rShoulder.visibility < 0.5) return { ...signals, poseFound: false };

  const shoulderTilt = Math.atan2(rShoulder.y - lShoulder.y, rShoulder.x - lShoulder.x);
  const shoulderWidth = Math.hypot(rShoulder.x - lShoulder.x, rShoulder.y - lShoulder.y);
  const faceSize = Math.max(
    Math.abs(nose.y - (lShoulder.y + rShoulder.y) / 2),
    0.02,
  );
  const distance = (shoulderWidth / faceSize) / (calibration?.faceToShoulderRatio ?? 1.55);

  // Slouch: nose x sits behind mid-hips (leaning back) or hips far below
  const midHipX = (lHip.x + rHip.x) / 2;
  const headOffset = Math.abs(nose.x - midHipX);
  const slouch = Math.min(1, headOffset * 3);

  return {
    ...signals,
    shoulderTilt,
    slouch,
    distance: Math.max(0.3, Math.min(2.5, distance)),
    poseFound: true,
  };
}

export function emptySignals(): FrameSignals {
  return {
    eyeContact: 0,
    yaw: 0,
    pitch: 0,
    headMovement: 0,
    blink: false,
    smile: 0,
    browTension: 0,
    shoulderTilt: 0,
    slouch: 0,
    distance: 1,
    faceFound: false,
    poseFound: false,
  };
}
