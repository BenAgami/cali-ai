import type {
  Orientation,
  ReadonlyFrameProcessor,
} from "react-native-vision-camera";
import type { PoseFrame } from "@repo/common";

export const POSE_MODEL_NAME = "blazepose_full";

export type CameraPosition = "front" | "back";

export type PoseSourceInfo = {
  poseModelName: typeof POSE_MODEL_NAME;
  poseModelVersion: string;
  aspectRatio: number;
};

export type PoseSource = {
  isReady: boolean;
  info: PoseSourceInfo | null;
  frameProcessor: ReadonlyFrameProcessor | undefined;
  onOutputOrientationChanged: (orientation: Orientation) => void;
};

export type UsePoseSourceOptions = {
  isActive: boolean;
  cameraPosition: CameraPosition;
  isPortrait: boolean;
  targetFps: number;
  /** Invoked on the JS thread. */
  onFrame: (frame: PoseFrame) => void;
};
