import { AppState, Platform, Vibration } from "react-native";
import {
  type AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
} from "expo-audio";

import restEndSound from "@assets/sounds/rest_end.wav";
import type { RestEndChoice } from "@src/constants/workoutSettings";
import {
  REST_SOUND_LEAD_MS,
  REST_VIBRATION_PATTERN,
  scheduleRestNotification,
} from "@src/notifications/restAlert";

/** A timer this late was paused in the background: the notification alerted. */
const MAX_DELAY_MS = 500;
/** The long beep takes 700 ms. Any later, the sound was interrupted. */
const MAX_SOUND_TAIL_MS = 1500;

/** `expo-audio` gives other apps their volume back 100 ms after a pause. */
const RESTORE_AUDIO_MODE_DELAY_MS = 300;

type StopAlert = () => void;

/** Runs `alert` at `startsAt`, unless the app isn't open then. */
const runWhileOpen = (startsAt: number, alert: () => void) =>
  setTimeout(() => {
    const isLate = Date.now() - startsAt > MAX_DELAY_MS;
    if (!isLate && AppState.currentState !== "background") alert();
  }, startsAt - Date.now());

let restoreTimer: ReturnType<typeof setTimeout> | undefined;

const lowerOtherApps = async () => {
  clearTimeout(restoreTimer);
  // An iPhone lowers other apps only if this also plays in silent mode.
  await setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: "duckOthers",
  });
};

/**
 * Back to an iPhone's default. The mode is for the whole app there, so the
 * spoken cues would also play in silent mode. Too early, and it stops music.
 */
const restoreAudioMode = () => {
  if (Platform.OS !== "ios") return;
  clearTimeout(restoreTimer);
  restoreTimer = setTimeout(() => {
    setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: "doNotMix",
    }).catch((e: unknown) => {
      console.warn("[playRestAlert] Failed to restore the audio mode", e);
    });
  }, RESTORE_AUDIO_MODE_DELAY_MS);
};

const playSoundAt = (restEndsAt: number): StopAlert => {
  const soundStartsAt = restEndsAt - REST_SOUND_LEAD_MS;
  /** A rest shorter than the sound starts in the middle of it. */
  const startsAt = Math.max(Date.now(), soundStartsAt);
  let player: AudioPlayer | null = createAudioPlayer(restEndSound);
  let hasStarted = false;
  let releaseTimer: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    clearTimeout(timer);
    clearTimeout(releaseTimer);
    backgroundListener.remove();
    // Pausing first gives other apps their volume back.
    player?.pause();
    player?.release();
    player = null;
    if (hasStarted) restoreAudioMode();
  };

  const play = async () => {
    try {
      await lowerOtherApps();
      if (startsAt > soundStartsAt) {
        await player?.seekTo((startsAt - soundStartsAt) / 1000);
      }
      player?.play();
    } catch (e) {
      console.warn("[playRestAlert] Failed to play the sound", e);
      release();
    }
  };

  player.addListener("playbackStatusUpdate", ({ didJustFinish }) => {
    if (didJustFinish) release();
  });
  // Otherwise, the rest of the sound would play on returning to the app.
  const backgroundListener = AppState.addEventListener("change", (state) => {
    if (state !== "background" || !hasStarted) return;
    release();
    // The notification with the beeps was due when this sound started.
    if (Date.now() < restEndsAt) {
      void scheduleRestNotification("vibrate", restEndsAt);
    }
  });
  const timer = runWhileOpen(startsAt, () => {
    hasStarted = true;
    // Another app can pause the sound, which would then resume mid-set.
    releaseTimer = setTimeout(
      release,
      restEndsAt + MAX_SOUND_TAIL_MS - Date.now(),
    );
    void play();
  });

  return () => {
    // When rest is over, the long beep has only just begun.
    if (Date.now() < restEndsAt || !hasStarted) release();
  };
};

const vibrateAt = (restEndsAt: number): StopAlert => {
  const timer = runWhileOpen(restEndsAt, () =>
    Vibration.vibrate(REST_VIBRATION_PATTERN),
  );
  return () => {
    // When rest is over, it is about to vibrate.
    if (Date.now() < restEndsAt) clearTimeout(timer);
  };
};

/**
 * Alerts in the open app when rest ends. The returned function stops it if
 * rest is cut short, and lets it finish if rest is over.
 */
export const playRestAlertAt = (
  choice: Exclude<RestEndChoice, "nothing">,
  restEndsAt: number,
): StopAlert =>
  choice === "sound" ? playSoundAt(restEndsAt) : vibrateAt(restEndsAt);
