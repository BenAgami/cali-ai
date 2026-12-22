import type { FormCameraView } from "../constants/form";
import {
  CAPTURE_LIMITS,
  type Keypoint,
  type PoseCapturePayload,
} from "../schemas/poseCapture";
import type { PoseFrame } from "./formSetup";

const round = (value: number, decimals: number): number =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

export const quantizeCapture = (
  payload: PoseCapturePayload,
): PoseCapturePayload => ({
  ...payload,
  durationSec: round(payload.durationSec, 3),
  frames: payload.frames.map((frame) => ({
    timestampSec: round(frame.timestampSec, 3),
    keypoints: frame.keypoints.map(
      ([x, y, v]): Keypoint => [round(x, 3), round(y, 3), round(v, 2)],
    ),
  })),
});

/** Rebases timestamps, caps the frame count and quantizes for upload. */
export const buildPoseCapturePayload = (
  frames: readonly PoseFrame[],
  meta: {
    poseModelName: string;
    poseModelVersion: string;
    aspectRatio: number;
    cameraView: FormCameraView;
    deviceModel?: string;
    appVersion?: string;
  },
): PoseCapturePayload => {
  const kept = frames.slice(0, CAPTURE_LIMITS.maxFrames);
  const first = kept[0];
  if (!first) throw new Error("No pose frames captured");

  const rebased = kept.map((frame) => ({
    timestampSec: Math.max(0, frame.timestampSec - first.timestampSec),
    keypoints: frame.keypoints,
  }));
  const lastTimestampSec = rebased[rebased.length - 1]?.timestampSec ?? 0;
  const rawFps =
    lastTimestampSec > 0 ? (kept.length - 1) / lastTimestampSec : 0;
  const fps = Math.min(
    CAPTURE_LIMITS.maxFps,
    Math.max(CAPTURE_LIMITS.minFps, rawFps),
  );

  return quantizeCapture({
    version: 1,
    poseModelName: meta.poseModelName,
    poseModelVersion: meta.poseModelVersion,
    fps,
    frameCount: rebased.length,
    durationSec: Math.min(
      CAPTURE_LIMITS.maxDurationSec,
      Math.max(lastTimestampSec, 0.001),
    ),
    cameraView: meta.cameraView,
    aspectRatio: meta.aspectRatio,
    ...(meta.deviceModel !== undefined && { deviceModel: meta.deviceModel }),
    ...(meta.appVersion !== undefined && { appVersion: meta.appVersion }),
    frames: rebased,
  });
};
