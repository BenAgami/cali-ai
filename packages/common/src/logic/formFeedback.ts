import {
  FORM_BAND_MIN_SCORE,
  FORM_BANDS,
  FORM_VIEW_HINTS,
  UNTRACKABLE_ADVICE,
  type FormAnalysisExercise,
  type FormBand,
  type UntrackableReason,
} from "../constants/form";

export const bandFromScore = (score: number): FormBand => {
  const rounded = Math.min(100, Math.max(0, Math.round(score)));
  for (const band of FORM_BANDS) {
    if (FORM_BAND_MIN_SCORE[band] <= rounded) return band;
  }
  return "POOR";
};

const VIEW_HINT_REASONS: readonly UntrackableReason[] = [
  "WRONG_VIEW",
  "OUT_OF_FRAME",
  "TOO_FAR",
];

const UNTRACKABLE_FALLBACK_ADVICE =
  "We couldn't analyse this recording. Try again with your whole body in view.";

/**
 * Advice strings in reason order, deduped; the view hint is appended once when
 * WRONG_VIEW, OUT_OF_FRAME or TOO_FAR is present. With no reasons (for example
 * stored reasons a later release renamed) it returns one generic line.
 */
export const buildUntrackableAdvice = (
  reasons: readonly UntrackableReason[],
  exerciseCode: FormAnalysisExercise,
): string[] => {
  const uniqueReasons = reasons.filter(
    (reason, index) => reasons.indexOf(reason) === index,
  );
  if (uniqueReasons.length === 0) {
    return [UNTRACKABLE_FALLBACK_ADVICE];
  }
  const advice = uniqueReasons.map((reason) => UNTRACKABLE_ADVICE[reason]);
  if (
    uniqueReasons.some((reason) => VIEW_HINT_REASONS.indexOf(reason) !== -1)
  ) {
    advice.push(FORM_VIEW_HINTS[exerciseCode]);
  }
  return advice;
};
