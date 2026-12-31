import { useCallback, useEffect, useState } from "react";

import { SPOKEN_RECORDING_STARTED } from "@src/constants/recordingMessages";
import { prepareSpeech, say, stopSpeaking } from "@src/utils/speech";

const SECOND_MS = 1000;
/** Counts without the voice if the phone never starts speaking. */
const VOICE_TIMEOUT_MS = 5000;

/** Plays the recorder's countdown without filming. */
export const useCountdownPreview = (input: {
  countdownSecs: number;
  isVoiceOn: boolean;
}) => {
  const { countdownSecs, isVoiceOn } = input;
  /** Null while nothing plays. At 0 it shows "Go" for a second. */
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [hasVoiceStarted, setHasVoiceStarted] = useState(false);
  const isPlaying = secondsLeft !== null;
  /** The first number stays until it is heard: the voice can take seconds to load. */
  const isWaitingForVoice = isPlaying && isVoiceOn && !hasVoiceStarted;
  const isCounting = isPlaying && !isWaitingForVoice;
  const text =
    secondsLeft === 0
      ? SPOKEN_RECORDING_STARTED
      : String(secondsLeft ?? countdownSecs);

  useEffect(() => {
    if (isVoiceOn) prepareSpeech();
  }, [isVoiceOn]);

  useEffect(() => {
    if (!isWaitingForVoice) return;
    const timeout = setTimeout(
      () => setHasVoiceStarted(true),
      VOICE_TIMEOUT_MS,
    );
    return () => clearTimeout(timeout);
  }, [isWaitingForVoice]);

  useEffect(() => {
    if (!isCounting) return;
    const timer = setInterval(() => {
      setSecondsLeft((seconds) => (seconds ? seconds - 1 : null));
    }, SECOND_MS);
    return () => clearInterval(timer);
  }, [isCounting]);

  useEffect(() => {
    if (!isPlaying || !isVoiceOn) return;
    let isCurrent = true;
    say(text, () => {
      if (isCurrent) setHasVoiceStarted(true);
    });
    return () => {
      isCurrent = false;
      stopSpeaking();
    };
  }, [isPlaying, isVoiceOn, text]);

  const start = useCallback(() => {
    setHasVoiceStarted(false);
    setSecondsLeft(countdownSecs);
  }, [countdownSecs]);
  const stop = useCallback(() => setSecondsLeft(null), []);

  return { text, isPlaying, start, stop };
};
