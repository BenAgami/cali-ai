/** Below this, the movement would look like a jump. */
const MIN_GLIDE_MS = 180;
const MAX_GLIDE_MS = 900;
const GLIDE_MS_PER_PIXEL = 1.6;

type PickerRelease = {
  /** In marks of the picker, and fractions of them. */
  position: number;
  /** In marks per millisecond. */
  velocity: number;
  /** How long the speed at release carries the picker on. */
  momentumMs: number;
  pixelsPerMark: number;
  min: number;
  max: number;
};

/**
 * Where a wheel, ruler or dial comes to rest after a drag or a flick. The app
 * calls it on the UI thread, so it is a worklet.
 */
export const getPickerGlide = ({
  position,
  velocity,
  momentumMs,
  pixelsPerMark,
  min,
  max,
}: PickerRelease): { mark: number; durationMs: number } => {
  "worklet";
  const mark = Math.min(
    max,
    Math.max(min, Math.round(position + velocity * momentumMs)),
  );
  const distance = Math.abs(mark - position) * pixelsPerMark;
  return {
    mark,
    durationMs: Math.min(
      MAX_GLIDE_MS,
      MIN_GLIDE_MS + distance * GLIDE_MS_PER_PIXEL,
    ),
  };
};
