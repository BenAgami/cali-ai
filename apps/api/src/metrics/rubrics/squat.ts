import { distance, median, mean, linearScore } from "../geometry";
import type { PoseSeries, Side } from "../types";
import {
  DEFAULT_SEGMENTATION,
  combine,
  definedScores,
  fatigueDropRule,
  frameAngle,
  jointPoint,
  leanAt,
  lockoutFrames,
  maxOf,
  maxSeverity,
  minOf,
  repFrames,
  requireSide,
  severityAbove,
  severityBelow,
  sideIndices,
} from "./shared";
import type { ExerciseRubric } from "./types";

// 05-RUBRICS sections 3, 4, 5, 6 and 8 (squat)
const MIN_KNEE_VISIBILITY = 0.6;
const BASELINE_SEC = 1;

/** Angle of the heel -> foot-index line from horizontal; NaN when missing. */
const heelLineDeg = (series: PoseSeries, frame: number, side: Side): number => {
  const joints = sideIndices(side);
  const heel = jointPoint(series, frame, joints.heel);
  const foot = jointPoint(series, frame, joints.footIndex);
  if (!heel || !foot) return Number.NaN;
  return (
    (Math.atan2(foot[1] - heel[1], Math.abs(foot[0] - heel[0])) * 180) / Math.PI
  );
};

const isKneeReliable = (series: PoseSeries, side: Side): boolean =>
  mean(series.visibility.map((row) => row[sideIndices(side).knee])) >=
  MIN_KNEE_VISIBILITY;

export const squatRubric: ExerciseRubric = {
  exerciseCode: "squat",
  isAssessed: { ROM: true, CORE: true, SYMMETRY: false },
  weights: { ROM: 0.5, CORE: 0.5, SYMMETRY: 0 },
  buildSetContext: (series, side) => {
    const joints = sideIndices(requireSide(side));
    const start = series.timestampsSec[0] ?? 0;
    const baseline = series.timestampsSec.flatMap((timestampSec, frame) =>
      timestampSec - start < BASELINE_SEC
        ? [heelLineDeg(series, frame, side!)]
        : [],
    );
    // Unmasked points: a low-visibility knee must still yield a thigh length.
    const thighs = series.rawPoints.map((row) =>
      distance(row[joints.hip], row[joints.knee]),
    );
    return {
      heelBaselineDeg: median(baseline.filter((v) => Number.isFinite(v))),
      thighLength: median(thighs),
    };
  },
  primarySignal: (series, side, context) => {
    const joints = sideIndices(requireSide(side));
    if (isKneeReliable(series, side!)) {
      return {
        signal: series.points.map((_, frame) => {
          const angle = frameAngle(
            series,
            frame,
            joints.hip,
            joints.knee,
            joints.ankle,
          );
          return Number.isFinite(angle) ? angle : null;
        }),
        params: {
          restLevel: "high",
          minAmplitude: 30,
          ...DEFAULT_SEGMENTATION,
        },
      };
    }
    const thigh = context.thighLength;
    return {
      signal: series.points.map((_, frame) => {
        const hip = jointPoint(series, frame, joints.hip);
        return hip && thigh > 0 ? -hip[1] / thigh : null;
      }),
      params: { restLevel: "high", minAmplitude: 0.5, ...DEFAULT_SEGMENTATION },
    };
  },
  extractFeatures: (series, rep, side, context) => {
    const joints = sideIndices(requireSide(side));
    const knees = repFrames(rep).map((frame) =>
      frameAngle(series, frame, joints.hip, joints.knee, joints.ankle),
    );
    const hip = jointPoint(series, rep.extremeIndex, joints.hip);
    const knee = jointPoint(series, rep.extremeIndex, joints.knee);
    const thigh = context.thighLength;
    return {
      minKneeDeg: minOf(knees),
      maxKneeDeg: maxOf(
        lockoutFrames(series, rep).map((frame) =>
          frameAngle(series, frame, joints.hip, joints.knee, joints.ankle),
        ),
      ),
      hipBelowKnee:
        hip && knee && thigh > 0 ? (hip[1] - knee[1]) / thigh : Number.NaN,
      trunkLeanDeg: leanAt(
        series,
        rep.extremeIndex,
        joints.hip,
        joints.shoulder,
      ),
      shinLeanDeg: leanAt(series, rep.extremeIndex, joints.ankle, joints.knee),
      heelRiseDeg: Math.abs(
        heelLineDeg(series, rep.extremeIndex, side!) - context.heelBaselineDeg,
      ),
      durationSec: rep.durationSec,
    };
  },
  scoreRep: (f) =>
    definedScores({
      ROM: combine([
        [linearScore(f.hipBelowKnee, 0.0, -0.15), 1],
        [linearScore(f.maxKneeDeg, 170, 150), 1],
      ]),
      CORE: combine([
        [linearScore(f.trunkLeanDeg - f.shinLeanDeg, 15, 40), 0.7],
        [linearScore(f.heelRiseDeg, 3, 15), 0.3],
      ]),
    }),
  repTags: [
    {
      tag: "SQ_SHALLOW_DEPTH",
      dimension: "ROM",
      label: "Shallow depth",
      cue: "Sit down until your hips are level with your knees.",
      detail: [
        "Stopping high cuts the part of the squat where your legs work hardest.",
        "Reaching hip level with your knees makes each rep a full one.",
      ],
      evaluate: (f) =>
        maxSeverity(
          severityBelow(f.hipBelowKnee, -0.05, -0.2),
          severityAbove(f.minKneeDeg, 110, null),
        ),
    },
    {
      tag: "SQ_EXCESSIVE_TRUNK_LEAN",
      dimension: "CORE",
      label: "Leaning forward a lot",
      cue: "Keep your chest up and sit your hips straight down.",
      detail: [
        "Leaning far forward shifts the work away from your legs.",
        "Keeping your chest up keeps the squat balanced and controlled.",
      ],
      evaluate: (f) =>
        f.trunkLeanDeg - f.shinLeanDeg > 25 || f.trunkLeanDeg > 60
          ? "MEDIUM"
          : null,
    },
    {
      tag: "SQ_HEEL_RISE",
      dimension: "CORE",
      label: "Heels lifting",
      cue: "Keep your whole foot on the floor and push through your heels.",
      detail: [
        "Lifting your heels makes you less stable and shifts your balance forward.",
        "Flat feet give you a steady base for every rep.",
      ],
      evaluate: (f) => severityAbove(f.heelRiseDeg, 10, null),
    },
    {
      tag: "SQ_INCOMPLETE_STAND",
      dimension: "ROM",
      label: "Not standing all the way up",
      cue: "Stand tall at the top of every rep.",
      detail: [
        "Standing all the way up finishes each rep before the next one starts.",
        "Stopping short of standing tall leaves part of the rep undone.",
      ],
      evaluate: (f) => (f.maxKneeDeg < 160 ? "LOW" : null),
    },
    {
      tag: "SQ_RUSHED_TEMPO",
      dimension: "CORE",
      label: "Bouncing through reps",
      cue: "Control the way down and pause briefly at the bottom.",
      detail: [
        "Bouncing lets momentum lift you instead of your legs.",
        "A controlled way down and a short pause make every rep count for more.",
      ],
      evaluate: (f) => (f.durationSec < 1.0 ? "LOW" : null),
    },
  ],
  setTags: [
    fatigueDropRule({
      feature: "hipBelowKnee",
      worseWhen: "lower",
      threshold: 0.1,
    }),
  ],
  positives: {
    depthFeature: "hipBelowKnee",
    depthStdMax: 0.05,
    lockoutFeature: "maxKneeDeg",
    fullRangeText: "You stood all the way up on every rep.",
    fullRangeTags: ["SQ_INCOMPLETE_STAND"],
    rushedTag: "SQ_RUSHED_TEMPO",
  },
  linkedPairs: [
    {
      tags: ["SQ_RUSHED_TEMPO", "SQ_SHALLOW_DEPTH"],
      text: [
        "Bouncing through the reps also cut your depth short.",
        "Moving fast made it easy to come up before reaching full depth.",
      ],
    },
    {
      tags: ["SQ_HEEL_RISE", "SQ_EXCESSIVE_TRUNK_LEAN"],
      text: [
        "Lifting your heels often tips your chest forward, so flat feet will help with both.",
      ],
    },
  ],
};
