import { useEffect, useRef } from "react";
import * as Speech from "expo-speech";

import {
  SPEECH_LANGUAGE,
  SPOKEN_RECORDING_STARTED,
  SPOKEN_RECORDING_STOPPED,
} from "@src/constants/recordingMessages";
import type { RecordedSetPhase } from "@src/hooks/useRecordedSet";

const GUIDANCE_DELAY_MS = 1500;
const GUIDANCE_REPEAT_MS = 6000;

const say = (text: string) => {
  void Speech.stop();
  Speech.speak(text, { language: SPEECH_LANGUAGE });
};

/**
 * Speaks the recorder's guidance so it works with the screen facing away
 * (back camera): placement advice, the countdown, a warning before the set
 * ends by itself, and start/stop of the set.
 */
export const useSpokenCues = (input: {
  phase: RecordedSetPhase;
  guidance: string | null;
  countdownSecondsLeft: number;
  stopsInSecs: number | null;
}) => {
  const { phase, guidance, countdownSecondsLeft, stopsInSecs } = input;

  useEffect(() => {
    if (phase !== "setup" || guidance === null) return;
    let repeat: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      say(guidance);
      repeat = setInterval(() => {
        say(guidance);
      }, GUIDANCE_REPEAT_MS);
    }, GUIDANCE_DELAY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(repeat);
    };
  }, [phase, guidance]);

  useEffect(() => {
    if (phase === "countdown" && countdownSecondsLeft > 0) {
      say(String(countdownSecondsLeft));
    }
  }, [phase, countdownSecondsLeft]);

  const isWarningSpokenRef = useRef(false);
  useEffect(() => {
    if (stopsInSecs !== null) {
      isWarningSpokenRef.current = true;
      say(String(stopsInSecs));
    } else if (isWarningSpokenRef.current) {
      isWarningSpokenRef.current = false;
      if (phase === "recording") void Speech.stop();
    }
  }, [phase, stopsInSecs]);

  useEffect(() => {
    if (phase === "recording") say(SPOKEN_RECORDING_STARTED);
    if (phase === "uploading") say(SPOKEN_RECORDING_STOPPED);
  }, [phase]);

  useEffect(
    () => () => {
      void Speech.stop();
    },
    [],
  );
};
