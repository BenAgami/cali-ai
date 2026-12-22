import type { Keypoint, PoseCapturePayload } from "@repo/common";

export const makeRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

export const makePayload = (
  frameCount: number,
  random: () => number,
  fps = 15,
): PoseCapturePayload => ({
  version: 1,
  poseModelName: "blazepose-full",
  poseModelVersion: "1",
  fps,
  frameCount,
  durationSec: frameCount / fps,
  frames: Array.from({ length: frameCount }, (_, index) => ({
    timestampSec: index / fps,
    keypoints: Array.from(
      { length: 33 },
      () => [random(), random(), random()] as Keypoint,
    ),
  })),
});
