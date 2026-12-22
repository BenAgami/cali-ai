import { gzipSync } from "node:zlib";

import {
  buildPoseCapturePayload,
  CAPTURE_LIMITS,
  poseCapturePayloadSchema,
  quantizeCapture,
  type Keypoint,
  type PoseFrame,
} from "@repo/common";

import { makePayload, makeRandom } from "../../helpers/poseCapturePayload";

describe("quantizeCapture", () => {
  it("rounds coordinates, visibility and timestamps and stays valid", () => {
    const payload = makePayload(2, makeRandom(2));
    payload.frames[1].timestampSec = 1 / 15;
    payload.frames[0].keypoints[0] = [0.123456, 0.987654, 0.987];

    const result = quantizeCapture(payload);

    expect(result.frames[1].timestampSec).toBe(0.067);
    expect(result.frames[0].keypoints[0]).toEqual([0.123, 0.988, 0.99]);
    expect(result.frameCount).toBe(payload.frameCount);
    expect(result.frames).toHaveLength(payload.frames.length);
    expect(poseCapturePayloadSchema.safeParse(result).success).toBe(true);
  });

  it("fits a worst-case 180 s, 15 fps, 33-keypoint capture under the cap", () => {
    const payload = makePayload(2700, makeRandom(42));
    const compressed = gzipSync(
      JSON.stringify(quantizeCapture(payload)),
    ).length;

    expect(compressed).toBeLessThan(CAPTURE_LIMITS.maxCompressedBytes);
  });
});

describe("buildPoseCapturePayload", () => {
  const meta = {
    poseModelName: "blazepose_full",
    poseModelVersion: "pose_landmarker_full.task@0.4.0",
    aspectRatio: 0.75,
    cameraView: "side" as const,
  };
  const keypoints = (): Keypoint[] =>
    Array.from({ length: 33 }, () => [0.123456, 0.654321, 0.987654]);

  const frameAt = (index: number, fps = 15): PoseFrame => ({
    timestampSec: 5 + index / fps,
    keypoints: keypoints(),
  });

  it("rebases timestamps to zero and passes the payload schema", () => {
    const frames = Array.from({ length: 30 }, (_, index) => frameAt(index));
    const payload = buildPoseCapturePayload(frames, meta);
    expect(payload.frames[0]?.timestampSec).toBe(0);
    expect(payload.fps).toBeCloseTo(15, 1);
    expect(payload.frameCount).toBe(30);
    expect(poseCapturePayloadSchema.safeParse(payload).success).toBe(true);
  });

  it("truncates to the frame cap", () => {
    const frames = Array.from(
      { length: CAPTURE_LIMITS.maxFrames + 50 },
      (_, index) => frameAt(index, 30),
    );
    const payload = buildPoseCapturePayload(frames, meta);
    expect(payload.frames).toHaveLength(CAPTURE_LIMITS.maxFrames);
    expect(payload.frameCount).toBe(CAPTURE_LIMITS.maxFrames);
    expect(payload.durationSec).toBeLessThanOrEqual(
      CAPTURE_LIMITS.maxDurationSec,
    );
  });

  it("clamps fps into the accepted range", () => {
    const slow = Array.from({ length: 3 }, (_, index) => frameAt(index, 1));
    expect(buildPoseCapturePayload(slow, meta).fps).toBe(CAPTURE_LIMITS.minFps);
    const fast = Array.from({ length: 5 }, (_, index) => frameAt(index, 200));
    expect(buildPoseCapturePayload(fast, meta).fps).toBe(CAPTURE_LIMITS.maxFps);
  });

  it("accepts a single frame", () => {
    const payload = buildPoseCapturePayload([frameAt(0)], meta);
    expect(poseCapturePayloadSchema.safeParse(payload).success).toBe(true);
  });

  it("quantizes coordinates", () => {
    const payload = buildPoseCapturePayload([frameAt(0), frameAt(1)], meta);
    expect(payload.frames[0]?.keypoints[0]).toEqual([0.123, 0.654, 0.99]);
  });

  it("includes optional device metadata only when given", () => {
    const frames = [frameAt(0), frameAt(1)];
    expect(buildPoseCapturePayload(frames, meta)).not.toHaveProperty(
      "deviceModel",
    );
    expect(
      buildPoseCapturePayload(frames, { ...meta, deviceModel: "SM-S926B" })
        .deviceModel,
    ).toBe("SM-S926B");
  });

  it("throws when no frames were captured", () => {
    expect(() => buildPoseCapturePayload([], meta)).toThrow(
      "No pose frames captured",
    );
  });
});
