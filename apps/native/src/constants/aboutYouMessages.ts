import type { AboutYouStep } from "@repo/common";

type StepText = {
  title: string;
  hint: string;
  /** Replaces the hint after Continue without an answer. */
  missing?: string;
};

export const ABOUT_YOU_TEXT: Record<AboutYouStep, StepText> = {
  SEX: {
    title: "Male or female?",
    hint: "Tap the one that fits you.",
    missing: "Tap one, or skip.",
  },
  BIRTH_DATE: {
    title: "Birth date",
    hint: "When were you born?",
    missing: "Set your birth date to continue.",
  },
  HEIGHT: { title: "Height", hint: "Fine-tunes your sets and reps." },
  WEIGHT: { title: "Weight", hint: "Your best guess is fine." },
};

/** None of these may say which age is required. */
export const WHY_WE_ASK = [
  {
    title: "Birth date",
    text: "Fits your AI workouts to your age, and tells us if you can use Cali AI.",
  },
  {
    title: "Sex",
    text: "Helps fit your AI workouts, and picks the figure you see. You can skip it.",
  },
  {
    title: "Height and weight",
    text: "Fine-tune the sets and reps in your AI workouts. You can change them in your profile anytime.",
  },
] as const;

export const WHY_WE_ASK_AI_NOTE =
  "To build AI workouts, we send your age, height and weight, and your sex if " +
  "you share it, to our AI provider, Anthropic. We ask for your OK first. We " +
  "send your age, not your birth date.";
