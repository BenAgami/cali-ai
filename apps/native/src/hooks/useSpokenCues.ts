import { useEffect, useRef } from "react";

import {
  SPOKEN_RECORDING_STARTED,
  SPOKEN_RECORDING_STOPPED,
} from "@src/constants/recordingMessages";
import type { RecordedSetPhase } from "@src/hooks/useRecordedSet";
import { prepareSpeech, say, stopSpeaking } from "@src/utils/speech";

const GUIDANCE_DELAY_MS = 1500;
const GUIDANCE_REPEAT_MS = 6000;

/**
 * Speaks the recorder's guidance so it works with the screen facing away
 * (back camera): placement advice, the countdown, a warning before the set
 * ends by itself, and start/stop of the set. Silent when the voice is off.
 */
export const useSpokenCues = (input: {
  isVoiceOn: boolean;
  phase: RecordedSetPhase;
  guidance: string | null;
  countdownSecondsLeft: number;
  stopsInSecs: number | null;
}) => {
  const { isVoiceOn, phase, guidance, countdownSecondsLeft, stopsInSecs } =
    input;

  useEffect(() => {
    if (isVoiceOn) prepareSpeech();
  }, [isVoiceOn]);

  useEffect(() => {
    if (!isVoiceOn || phase !== "setup" || guidance === null) return;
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
  }, [isVoiceOn, phase, guidance]);

  useEffect(() => {
    if (isVoiceOn && phase === "countdown" && countdownSecondsLeft > 0) {
      say(String(countdownSecondsLeft));
    }
  }, [isVoiceOn, phase, countdownSecondsLeft]);

  const isWarningSpokenRef = useRef(false);
  useEffect(() => {
    if (!isVoiceOn) return;
    if (stopsInSecs !== null) {
      isWarningSpokenRef.current = true;
      say(String(stopsInSecs));
    } else if (isWarningSpokenRef.current) {
      isWarningSpokenRef.current = false;
      if (phase === "recording") stopSpeaking();
    }
  }, [isVoiceOn, phase, stopsInSecs]);

  useEffect(() => {
    if (!isVoiceOn) return;
    if (phase === "recording") say(SPOKEN_RECORDING_STARTED);
    if (phase === "uploading") say(SPOKEN_RECORDING_STOPPED);
  }, [isVoiceOn, phase]);

  useEffect(() => stopSpeaking, []);
};
