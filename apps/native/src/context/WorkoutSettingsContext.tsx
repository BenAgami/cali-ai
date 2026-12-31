import React, {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { SegmentOption } from "@src/components/SegmentedControl";
import {
  CAMERA_OPTIONS,
  COUNTDOWN_OPTIONS,
  type CountdownChoice,
  DEFAULT_WORKOUT_SETTINGS,
  REST_END_OPTIONS,
  type RestEndChoice,
  VOICE_OPTIONS,
  type VoiceChoice,
  type WorkoutSettings,
} from "@src/constants/workoutSettings";
import type { CameraPosition } from "@src/pose/types";

const VOICE_KEY = "workoutVoice";
const COUNTDOWN_KEY = "workoutCountdown";
const STARTING_CAMERA_KEY = "workoutStartingCamera";
const REST_END_KEY = "workoutRestEnd";

type WorkoutSettingsContextType = WorkoutSettings & {
  chooseVoice: (voice: VoiceChoice) => void;
  chooseCountdown: (countdown: CountdownChoice) => void;
  chooseStartingCamera: (camera: CameraPosition) => void;
  chooseRestEnd: (restEnd: RestEndChoice) => void;
};

const WorkoutSettingsContext = createContext<WorkoutSettingsContextType | null>(
  null,
);

const saveSetting = async (key: string, value: string) => {
  try {
    await AsyncStorage.setItem(key, value);
  } catch (e) {
    console.warn("[WorkoutSettingsContext] Failed to save a setting", e);
  }
};

const loadSetting = async <Value extends string>(
  key: string,
  options: readonly SegmentOption<Value>[],
): Promise<Value | undefined> => {
  const saved = await AsyncStorage.getItem(key);
  return options.find(({ value }) => value === saved)?.value;
};

/** How a workout runs on this phone. Children wait for the saved values. */
export const WorkoutSettingsProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [settings, setSettings] = useState(DEFAULT_WORKOUT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const [voice, countdown, startingCamera, restEnd] = await Promise.all([
          loadSetting(VOICE_KEY, VOICE_OPTIONS),
          loadSetting(COUNTDOWN_KEY, COUNTDOWN_OPTIONS),
          loadSetting(STARTING_CAMERA_KEY, CAMERA_OPTIONS),
          loadSetting(REST_END_KEY, REST_END_OPTIONS),
        ]);
        setSettings((current) => ({
          voice: voice ?? current.voice,
          countdown: countdown ?? current.countdown,
          startingCamera: startingCamera ?? current.startingCamera,
          restEnd: restEnd ?? current.restEnd,
        }));
      } catch (e) {
        console.warn("[WorkoutSettingsContext] Failed to load settings", e);
      } finally {
        setIsLoading(false);
      }
    };
    void loadSettings();
  }, []);

  const chooseVoice = (voice: VoiceChoice) => {
    setSettings((current) => ({ ...current, voice }));
    void saveSetting(VOICE_KEY, voice);
  };

  const chooseCountdown = (countdown: CountdownChoice) => {
    setSettings((current) => ({ ...current, countdown }));
    void saveSetting(COUNTDOWN_KEY, countdown);
  };

  const chooseStartingCamera = (startingCamera: CameraPosition) => {
    setSettings((current) => ({ ...current, startingCamera }));
    void saveSetting(STARTING_CAMERA_KEY, startingCamera);
  };

  const chooseRestEnd = (restEnd: RestEndChoice) => {
    setSettings((current) => ({ ...current, restEnd }));
    void saveSetting(REST_END_KEY, restEnd);
  };

  if (isLoading) return null;

  return (
    <WorkoutSettingsContext.Provider
      value={{
        ...settings,
        chooseVoice,
        chooseCountdown,
        chooseStartingCamera,
        chooseRestEnd,
      }}
    >
      {children}
    </WorkoutSettingsContext.Provider>
  );
};

export const useWorkoutSettings = (): WorkoutSettingsContextType => {
  const context = useContext(WorkoutSettingsContext);
  if (!context) {
    throw new Error(
      "useWorkoutSettings must be used within a WorkoutSettingsProvider",
    );
  }
  return context;
};
