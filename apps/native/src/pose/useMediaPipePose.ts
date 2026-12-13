import { useCallback, useRef, useState } from "react";
import type { Orientation } from "react-native-vision-camera";
import {
  Delegate,
  RunningMode,
  usePoseDetection,
  type DetectionError,
  type MediaPipeSolution,
  type PoseDetectionResultBundle,
} from "react-native-mediapipe-posedetection";
import {
  BLAZEPOSE_KEYPOINT_COUNT,
  type Keypoint,
  type PoseFrame,
} from "@repo/common";

import {
  POSE_MODEL_NAME,
  type PoseSource,
  type PoseSourceInfo,
  type UsePoseSourceOptions,
} from "./types";

const MODEL_FILE = "pose_landmarker_full.task";
const PLUGIN_VERSION = "0.4.0";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Turns landmarks from the camera sensor's landscape frame into an upright
 * view. The turn differs per camera, because the front and back sensors are
 * mounted 180 degrees apart. Android frames are not mirrored, so left and right
 * stay correct.
 */
const toUpright = (
  x: number,
  y: number,
  isFront: boolean,
  isPortrait: boolean,
  isLandscapeFlipped: boolean,
): [x: number, y: number] => {
  if (!isPortrait) return isLandscapeFlipped ? [1 - x, 1 - y] : [x, y];
  return isFront ? [y, 1 - x] : [1 - y, x];
};

/**
 * Whether the landscape frame is upside down. The back sensor is upright in
 * "landscape-left" and the front sensor in "landscape-right"; the other way
 * round needs a 180 degree turn. Until the camera reports an orientation, the
 * frame is assumed upright.
 */
const isLandscapeFlippedFor = (
  orientation: Orientation | null,
  isFront: boolean,
): boolean => {
  if (orientation === null) return false;
  if (orientation === "landscape-left" || orientation === "landscape-right") {
    return orientation !== (isFront ? "landscape-right" : "landscape-left");
  }
  return false;
};

const emptyKeypoints = (): Keypoint[] =>
  Array.from({ length: BLAZEPOSE_KEYPOINT_COUNT }, (): Keypoint => [0, 0, 0]);

type MediaPipePoseSource = PoseSource & {
  delegate: "GPU" | "CPU";
  lastError: string | null;
};

export const useMediaPipePose = (
  options: UsePoseSourceOptions,
): MediaPipePoseSource => {
  const { isActive, cameraPosition, isPortrait, targetFps, onFrame } = options;
  const [delegate, setDelegate] = useState<"GPU" | "CPU">("GPU");
  const [info, setInfo] = useState<PoseSourceInfo | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const hasReceivedResult = useRef(false);
  const startMs = useRef(Date.now());
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  const cameraPositionRef = useRef(cameraPosition);
  cameraPositionRef.current = cameraPosition;
  const isPortraitRef = useRef(isPortrait);
  isPortraitRef.current = isPortrait;
  const orientationRef = useRef<Orientation | null>(null);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  const onResults = useCallback((bundle: PoseDetectionResultBundle) => {
    if (!isActiveRef.current) return;
    hasReceivedResult.current = true;
    const landmarks = bundle.results[0]?.landmarks[0];
    const isFront = cameraPositionRef.current === "front";
    const isLandscapeFlipped = isLandscapeFlippedFor(
      orientationRef.current,
      isFront,
    );
    const keypoints: Keypoint[] =
      landmarks && landmarks.length === BLAZEPOSE_KEYPOINT_COUNT
        ? landmarks.map((landmark): Keypoint => {
            const [x, y] = toUpright(
              landmark.x,
              landmark.y,
              isFront,
              isPortraitRef.current,
              isLandscapeFlipped,
            );
            return [x, y, clamp01(landmark.visibility ?? 0)];
          })
        : emptyKeypoints();
    const frame: PoseFrame = {
      timestampSec: (Date.now() - startMs.current) / 1000,
      keypoints,
    };
    if (bundle.inputImageHeight > 0) {
      const sensorAspectRatio =
        bundle.inputImageWidth / bundle.inputImageHeight;
      const aspectRatio = isPortraitRef.current
        ? 1 / sensorAspectRatio
        : sensorAspectRatio;
      setInfo((previous) =>
        previous && previous.aspectRatio === aspectRatio
          ? previous
          : {
              poseModelName: POSE_MODEL_NAME,
              poseModelVersion: `${MODEL_FILE}@${PLUGIN_VERSION}`,
              aspectRatio,
            },
      );
    }
    onFrameRef.current(frame);
  }, []);

  const onError = useCallback((error: DetectionError) => {
    setLastError(error.message);
    if (!hasReceivedResult.current) setDelegate("CPU");
  }, []);

  const solution: MediaPipeSolution = usePoseDetection(
    { onResults, onError },
    RunningMode.LIVE_STREAM,
    MODEL_FILE,
    {
      numPoses: 1,
      delegate: delegate === "GPU" ? Delegate.GPU : Delegate.CPU,
      fpsMode: targetFps,
      mirrorMode: "no-mirror",
    },
  );

  const { cameraOrientationChangedHandler } = solution;
  const onOutputOrientationChanged = useCallback(
    (orientation: Orientation) => {
      orientationRef.current = orientation;
      cameraOrientationChangedHandler(orientation);
    },
    [cameraOrientationChangedHandler],
  );

  return {
    isReady: true,
    info,
    frameProcessor: solution.frameProcessor,
    delegate,
    lastError,
    onOutputOrientationChanged,
  };
};
