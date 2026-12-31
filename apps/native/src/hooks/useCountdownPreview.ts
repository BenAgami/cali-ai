import { useCallback, useEffect, useState } from "react";

import { SPOKEN_RECORDING_STARTED } from "@src/constants/recordingMessages";
import { say, stopSpeaking } from "@src/utils/speech";

const SECOND_MS = 1000;

/** Plays the recorder's countdown without filming. */
export const useCountdownPreview = (input: {
  countdownSecs: number;
  isVoiceOn: boolean;
}) => {
  const { countdownSecs, isVoiceOn } = input;
  /** Null while nothing plays. At 0 it shows "Go" for a second. */
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const isPlaying = secondsLeft !== null;
  const text =
    secondsLeft === 0
      ? SPOKEN_RECORDING_STARTED
      : String(secondsLeft ?? countdownSecs);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setSecondsLeft((seconds) => (seconds ? seconds - 1 : null));
    }, SECOND_MS);
    return () => clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying || !isVoiceOn) return;
    say(text);
    return stopSpeaking;
  }, [isPlaying, isVoiceOn, text]);

  const start = useCallback(
    () => setSecondsLeft(countdownSecs),
    [countdownSecs],
  );
  const stop = useCallback(() => setSecondsLeft(null), []);

  return { text, isPlaying, start, stop };
};
