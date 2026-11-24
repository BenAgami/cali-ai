import type { ExperienceLevel, FormBand, FormDimension } from "@repo/common";

import { getRubric } from "./rubrics";
import type { ExerciseRubric } from "./rubrics/types";
import { DETECTION_FRACTION } from "./selectFindings";
import type {
  DetectedFinding,
  FindingSeverity,
  ScoredFormMetrics,
} from "./types";

/** Bump whenever reviewed template text or composition rules change. */
export const FEEDBACK_TEMPLATE_VERSION = "feedback-templates-v1";

const MAX_POSITIVES = 3;
const MIN_RATE_CHANGE = 0.25;
const MIN_REPS_FOR_FATIGUE = 3;
const FATIGUE_TAG = "FATIGUE_DROP";

type Variants = readonly [string, ...string[]];

export type FormFeedbackCorrection = {
  tag: string;
  dimension: FormDimension;
  severity: FindingSeverity;
  title: string;
  cue: string;
  detail: string;
  repNumbers: number[];
};

export type FormFeedback = {
  summary: string;
  positives: { text: string; repNumbers: number[] }[];
  corrections: FormFeedbackCorrection[];
};

/** Per-tag rep counts of the user's previous scored set of the same exercise. */
export type PreviousSet = {
  repCount: number;
  tagCounts: Record<string, number>;
};

export type ComposeFeedbackInput = {
  metrics: ScoredFormMetrics;
  experienceLevel: ExperienceLevel | null;
  previous: PreviousSet | null;
  seed: number;
};

const OPENERS: Record<FormBand, Variants> = {
  EXCELLENT: ["Excellent set of", "Great set of", "Really clean set of"],
  GOOD: ["Good set of", "Solid set of", "Nice set of"],
  FAIR: ["Decent set of", "Steady set of", "Fair set of"],
  NEEDS_WORK: ["Good effort on", "Honest work on", "Solid effort on"],
  POOR: ["Good effort on", "You put in", "Hard work on"],
};

const CLEAN_ENDINGS: Variants = [
  "with nothing to fix this time",
  "and your form held up throughout",
];
const KEEP_PRACTISING_ENDINGS: Variants = [
  "and no single fix stood out, so keep practising to make every rep smoother",
  "and no single fix stood out; steady practice will make each rep cleaner",
];
const FATIGUE_LINKS: Variants = [
  "It showed up in your last reps, as you got tired.",
  "It crept in near the end of the set, as you tired.",
];

// FNV-1a: a stable, dependency-free string hash for picking variants.
const hash = (text: string): number => {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

const pick = (variants: Variants, seed: number, slot: string): string =>
  variants[hash(`${seed}:${slot}`) % variants.length] ?? variants[0];

const lowerFirst = (text: string): string =>
  text.charAt(0).toLowerCase() + text.slice(1);

const asClause = (sentence: string): string =>
  lowerFirst(sentence.replace(/[.!]+$/, ""));

/** "rep 3", "reps 3 and 4", "reps 2, 3 and 4". */
const formatReps = (repNumbers: number[]): string => {
  const sorted = [...new Set(repNumbers)].sort((a, b) => a - b);
  if (sorted.length === 1) return `rep ${sorted[0]}`;
  return `reps ${sorted.slice(0, -1).join(", ")} and ${sorted[sorted.length - 1]}`;
};

const pairKey = (a: string, b: string): string => [a, b].sort().join("+");

type Context = {
  metrics: ScoredFormMetrics;
  rubric: ExerciseRubric;
  previous: PreviousSet | null;
  seed: number;
  isBeginner: boolean;
  usedLinks: Set<string>;
};

const repCountWithTag = (ctx: Context, tag: string): number =>
  ctx.metrics.reps.filter((rep) => rep.tags.some((t) => t.tag === tag)).length;

const isRepTag = (ctx: Context, tag: string): boolean =>
  ctx.rubric.repTags.some((rule) => rule.tag === tag);

type RateChange = {
  direction: "better" | "worse";
  affectedNow: number;
  affectedBefore: number;
};

const rateChangeSinceLastSet = (
  ctx: Context,
  tag: string,
): RateChange | null => {
  const { previous, metrics } = ctx;
  if (!previous || previous.repCount === 0 || !isRepTag(ctx, tag)) return null;
  const affectedNow = repCountWithTag(ctx, tag);
  const affectedBefore = previous.tagCounts[tag] ?? 0;
  const delta =
    affectedNow / metrics.repCount - affectedBefore / previous.repCount;
  if (delta <= -MIN_RATE_CHANGE)
    return { direction: "better", affectedNow, affectedBefore };
  if (delta >= MIN_RATE_CHANGE)
    return { direction: "worse", affectedNow, affectedBefore };
  return null;
};

const cueFor = (ctx: Context, finding: DetectedFinding): string =>
  (ctx.isBeginner ? finding.beginnerCue : undefined) ?? finding.cue;

/**
 * Picks at most one sentence linking this correction to something else.
 *
 * Uses the first rule that applies:
 * 1. The rubric lists it as a known pair with another detected tag.
 * 2. Another correction happened on at least half of the same reps.
 * 3. It happened only in the last third of the set (fatigue).
 *
 * A pair is linked only once per set.
 */
const linkFor = (ctx: Context, finding: DetectedFinding): string | null => {
  const { metrics, rubric, seed, usedLinks } = ctx;

  for (const pair of rubric.linkedPairs) {
    const [a, b] = pair.tags;
    const other = finding.tag === a ? b : finding.tag === b ? a : null;
    if (!other || !metrics.detectedTags.includes(other)) continue;
    const key = pairKey(a, b);
    if (usedLinks.has(key)) continue;
    usedLinks.add(key);
    return pick(pair.text, seed, `pair:${key}`);
  }

  for (const other of metrics.corrections) {
    if (other.tag === finding.tag) continue;
    const shared = finding.repNumbers.filter((rep) =>
      other.repNumbers.includes(rep),
    );
    const smaller = Math.min(
      finding.repNumbers.length,
      other.repNumbers.length,
    );
    if (shared.length === 0 || shared.length * 2 < smaller) continue;
    const key = pairKey(finding.tag, other.tag);
    if (usedLinks.has(key)) continue;
    usedLinks.add(key);
    return `On ${formatReps(shared)}, this came together with ${lowerFirst(other.label)}.`;
  }

  if (finding.tag !== FATIGUE_TAG && metrics.repCount >= MIN_REPS_FOR_FATIGUE) {
    const cutoff = metrics.repCount - Math.ceil(metrics.repCount / 3);
    if (finding.repNumbers.every((rep) => rep > cutoff)) {
      return pick(FATIGUE_LINKS, seed, `fatigue:${finding.tag}`);
    }
  }
  return null;
};

const rateChangeSentence = (ctx: Context, change: RateChange): string => {
  const { repCount } = ctx.metrics;
  const previousCount = ctx.previous?.repCount ?? 0;
  const way = change.direction === "better" ? "down" : "up";
  return `That's ${change.affectedNow} of ${repCount} reps, ${way} from ${change.affectedBefore} of ${previousCount} last time.`;
};

const composeCorrection = (
  ctx: Context,
  finding: DetectedFinding,
): FormFeedbackCorrection => {
  const change = rateChangeSinceLastSet(ctx, finding.tag);
  const detail = [
    pick(finding.detail, ctx.seed, `detail:${finding.tag}`),
    linkFor(ctx, finding),
    change ? rateChangeSentence(ctx, change) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" ");

  return {
    tag: finding.tag,
    dimension: finding.dimension,
    severity: finding.severity,
    title: finding.label,
    cue: cueFor(ctx, finding),
    detail,
    repNumbers: [...new Set(finding.repNumbers)].sort((a, b) => a - b),
  };
};

/** Finds the label of a mistake from the previous set that no rep shows now. */
const fixedSincePrevious = (ctx: Context): string | null => {
  const { previous } = ctx;
  if (!previous || previous.repCount === 0) return null;
  const fixed = ctx.rubric.repTags
    .map((rule) => ({
      label: rule.label,
      rate: (previous.tagCounts[rule.tag] ?? 0) / previous.repCount,
      affectedNow: repCountWithTag(ctx, rule.tag),
    }))
    .filter((t) => t.rate >= DETECTION_FRACTION && t.affectedNow === 0)
    .sort((a, b) => b.rate - a.rate);
  return fixed[0]?.label ?? null;
};

const composeSummary = (ctx: Context, fixedLabel: string | null): string => {
  const { metrics, seed } = ctx;
  const start = `${pick(OPENERS[metrics.band], seed, "opener")} ${metrics.repCount} reps`;
  const top = metrics.corrections[0];

  if (!top) {
    if (fixedLabel) {
      return `${start}, and you fixed what held you back last time.`;
    }
    const isStrong = metrics.band === "EXCELLENT" || metrics.band === "GOOD";
    const ending = pick(
      isStrong ? CLEAN_ENDINGS : KEEP_PRACTISING_ENDINGS,
      seed,
      "clean",
    );
    return `${start} ${ending}.`;
  }

  const cue = asClause(cueFor(ctx, top));
  const change = rateChangeSinceLastSet(ctx, top.tag);
  if (change?.direction === "better") {
    return `${start} with progress since your last set; keep going: ${cue}.`;
  }
  if (change?.direction === "worse") {
    return `${start}; more reps needed work than last time, so ${cue}.`;
  }
  const isEveryRep = top.repNumbers.length >= metrics.repCount;
  return pick(
    [
      `${start}; ${isEveryRep ? "on every rep" : `on ${formatReps(top.repNumbers)}`}, ${cue}.`,
      `${start}; next time, ${cue}.`,
    ],
    seed,
    "summary",
  );
};

/**
 * Builds the post-set feedback from the server's findings with reviewed
 * template text. Pure and deterministic for a given seed: findings, severity
 * and rep numbers all come from the metrics; only the wording varies.
 */
export const composeFeedback = (input: ComposeFeedbackInput): FormFeedback => {
  const { metrics, experienceLevel, previous, seed } = input;
  const ctx: Context = {
    metrics,
    rubric: getRubric(metrics.exerciseCode),
    previous,
    seed,
    isBeginner: experienceLevel === null || experienceLevel === "BEGINNER",
    usedLinks: new Set(),
  };

  const fixedLabel = fixedSincePrevious(ctx);
  const allReps = metrics.reps.map((rep) => rep.repNumber);
  const historyPositive = fixedLabel
    ? [
        {
          text: pick(
            [
              `No more "${lowerFirst(fixedLabel)}" since your last set.`,
              `"${fixedLabel}" from your last set didn't show up this time.`,
            ],
            seed,
            "fixed",
          ),
          repNumbers: allReps,
        },
      ]
    : [];

  return {
    summary: composeSummary(ctx, fixedLabel),
    positives: [
      ...historyPositive,
      ...metrics.positives.map((p) => ({
        text: p.text,
        repNumbers: p.repNumbers,
      })),
    ].slice(0, MAX_POSITIVES),
    corrections: metrics.corrections.map((finding) =>
      composeCorrection(ctx, finding),
    ),
  };
};
