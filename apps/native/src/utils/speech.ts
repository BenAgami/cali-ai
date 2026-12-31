import * as Speech from "expo-speech";

import { SPEECH_LANGUAGE } from "@src/constants/recordingMessages";

export const stopSpeaking = () => {
  void Speech.stop();
};

/** Interrupts what is being said. */
export const say = (text: string) => {
  stopSpeaking();
  Speech.speak(text, { language: SPEECH_LANGUAGE });
};
