import type { SegmentOption } from "@src/components/SegmentedControl";
import type { CameraPosition } from "@src/pose/types";

export type VoiceChoice = "on" | "off";
/** In seconds. Text, because that is what the phone saves. */
export type CountdownChoice = "3" | "5" | "10";
export type RestEndChoice = "sound" | "vibrate" | "nothing";

export type WorkoutSettings = {
  voice: VoiceChoice;
  countdown: CountdownChoice;
  startingCamera: CameraPosition;
  restEnd: RestEndChoice;
};

export const DEFAULT_WORKOUT_SETTINGS: WorkoutSettings = {
  voice: "on",
  countdown: "5",
  startingCamera: "front",
  restEnd: "sound",
};

export const VOICE_OPTIONS: SegmentOption<VoiceChoice>[] = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];

export const COUNTDOWN_OPTIONS: SegmentOption<CountdownChoice>[] = [
  { value: "3", label: "3 s" },
  { value: "5", label: "5 s" },
  { value: "10", label: "10 s" },
];

export const CAMERA_OPTIONS: SegmentOption<CameraPosition>[] = [
  { value: "front", label: "Front" },
  { value: "back", label: "Back" },
];

export const REST_END_OPTIONS: SegmentOption<RestEndChoice>[] = [
  { value: "sound", label: "Sound" },
  { value: "vibrate", label: "Vibrate" },
  { value: "nothing", label: "Nothing" },
];
