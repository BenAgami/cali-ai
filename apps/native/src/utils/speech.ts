import * as Speech from "expo-speech";

import { SPEECH_LANGUAGE } from "@src/constants/recordingMessages";

export const stopSpeaking = () => {
  void Speech.stop();
};

/**
 * Loads Android's speech engine, so the first words aren't late. Any call
 * loads it, and stopping makes no sound.
 */
export const prepareSpeech = () => {
  stopSpeaking();
};

/**
 * Interrupts what is being said. `onStarted` runs when the text is first
 * heard, or when it can't be spoken.
 */
export const say = (text: string, onStarted?: () => void) => {
  stopSpeaking();
  Speech.speak(text, {
    language: SPEECH_LANGUAGE,
    onStart: onStarted,
    onError: onStarted,
  });
};
