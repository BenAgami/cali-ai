import type { MarkLayout } from "@src/constants/bodyPickers";

const MAJOR_LENGTH = 24;
const MEDIUM_LENGTH = 16;
const MINOR_LENGTH = 10;
/** Marks near the pointer grow by up to this much. */
const NEAR_GROWTH = 8;
const NEAR_SPREAD = 900;

/** How far the numbers reach outside the marks that are drawn. */
export type MarkRange = { min: number; max: number };

export type MarkPaths = { major: string; minor: string };

type MarkOptions = MarkRange & MarkLayout & { position: number };

const getMarkLength = (
  mark: number,
  offset: number,
  { majorEvery, mediumEvery }: MarkLayout,
): number => {
  "worklet";
  const length =
    mark % majorEvery === 0
      ? MAJOR_LENGTH
      : mark % mediumEvery === 0
        ? MEDIUM_LENGTH
        : MINOR_LENGTH;
  return length + NEAR_GROWTH * Math.exp(-(offset * offset) / NEAR_SPREAD);
};

/** Marks at the right edge of a ruler, with larger values further up. */
export const buildRulerMarks = (
  options: MarkOptions,
  {
    width,
    height,
    pointerY,
  }: { width: number; height: number; pointerY: number },
): MarkPaths => {
  "worklet";
  const { position, min, max, pixelsPerMark, majorEvery } = options;
  const first = Math.max(
    min,
    Math.floor(position - (height - pointerY) / pixelsPerMark),
  );
  const last = Math.min(max, Math.ceil(position + pointerY / pixelsPerMark));
  let major = "";
  let minor = "";
  for (let mark = first; mark <= last; mark++) {
    const offset = (mark - position) * pixelsPerMark;
    const y = (pointerY - offset).toFixed(1);
    const x = (width - getMarkLength(mark, offset, options)).toFixed(1);
    const line = `M${width} ${y}H${x}`;
    if (mark % majorEvery === 0) major += line;
    else minor += line;
  }
  return { major, minor };
};

/** Marks around the top of a large circle, with larger values to the right. */
export const buildDialMarks = (
  options: MarkOptions,
  {
    width,
    top,
    circleRadius,
  }: { width: number; top: number; circleRadius: number },
): MarkPaths => {
  "worklet";
  const { position, min, max, pixelsPerMark, majorEvery } = options;
  const reach = width / 2 / pixelsPerMark + 1;
  const first = Math.max(min, Math.floor(position - reach));
  const last = Math.min(max, Math.ceil(position + reach));
  const centerX = width / 2;
  const centerY = top + circleRadius;
  let major = "";
  let minor = "";
  for (let mark = first; mark <= last; mark++) {
    const offset = (mark - position) * pixelsPerMark;
    const sin = Math.sin(offset / circleRadius);
    const cos = Math.cos(offset / circleRadius);
    const inner = circleRadius - getMarkLength(mark, offset, options);
    const line =
      `M${(centerX + circleRadius * sin).toFixed(1)} ${(centerY - circleRadius * cos).toFixed(1)}` +
      `L${(centerX + inner * sin).toFixed(1)} ${(centerY - inner * cos).toFixed(1)}`;
    if (mark % majorEvery === 0) major += line;
    else minor += line;
  }
  return { major, minor };
};

/** The marks with a number that can be in sight around `nearestMark`. */
export const getNumberedMarks = (
  nearestMark: number,
  reach: number,
  { min, max, majorEvery }: MarkRange & MarkLayout,
): number[] => {
  const first = Math.ceil(Math.max(min, nearestMark - reach) / majorEvery);
  const last = Math.floor(Math.min(max, nearestMark + reach) / majorEvery);
  return Array.from(
    { length: Math.max(0, last - first + 1) },
    (_, index) => (first + index) * majorEvery,
  );
};
