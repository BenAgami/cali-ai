import { hipOffsetRatio, mean, linearScore } from "../geometry";
import {
  DEFAULT_SEGMENTATION,
  combine,
  definedScores,
  fatigueDropRule,
  frameAngle,
  jointPoint,
  lockoutFrames,
  maxOf,
  minOf,
  repFrames,
  requireSide,
  severityAbove,
  severityBelow,
  sideIndices,
} from "./shared";
import type { ExerciseRubric } from "./types";

// 05-RUBRICS sections 3, 4, 5, 6 and 8 (push_up)
const bodyLine = (offset: number): number =>
  offset >= 0
    ? linearScore(offset, 0.03, 0.15)
    : linearScore(-offset, 0.04, 0.16);

export const pushUpRubric: ExerciseRubric = {
  exerciseCode: "push_up",
  isAssessed: { ROM: true, CORE: true, SYMMETRY: false },
  weights: { ROM: 0.5, CORE: 0.5, SYMMETRY: 0 },
  buildSetContext: () => ({}),
  primarySignal: (series, side) => {
    const joints = sideIndices(requireSide(side));
    return {
      signal: series.points.map((_, frame) => {
        const angle = frameAngle(
          series,
          frame,
          joints.shoulder,
          joints.elbow,
          joints.wrist,
        );
        return Number.isFinite(angle) ? angle : null;
      }),
      params: { restLevel: "high", minAmplitude: 40, ...DEFAULT_SEGMENTATION },
    };
  },
  extractFeatures: (series, rep, side) => {
    const joints = sideIndices(requireSide(side));
    const frames = repFrames(rep);
    const offsets = frames.map((frame) => {
      const shoulder = jointPoint(series, frame, joints.shoulder);
      const hip = jointPoint(series, frame, joints.hip);
      const ankle = jointPoint(series, frame, joints.ankle);
      return shoulder && hip && ankle
        ? hipOffsetRatio(shoulder, hip, ankle)
        : Number.NaN;
    });
    const elbows = frames.map((frame) =>
      frameAngle(series, frame, joints.shoulder, joints.elbow, joints.wrist),
    );
    return {
      minElbowDeg: minOf(elbows),
      maxElbowDeg: maxOf(
        lockoutFrames(series, rep).map((frame) =>
          frameAngle(
            series,
            frame,
            joints.shoulder,
            joints.elbow,
            joints.wrist,
          ),
        ),
      ),
      meanHipOffset: mean(offsets.filter((v) => Number.isFinite(v))),
      durationSec: rep.durationSec,
    };
  },
  scoreRep: (f) =>
    definedScores({
      ROM: combine([
        [linearScore(f.minElbowDeg, 90, 130), 1],
        [linearScore(f.maxElbowDeg, 165, 140), 1],
      ]),
      CORE: combine([
        [bodyLine(f.meanHipOffset), 0.85],
        [linearScore(f.durationSec, 1.5, 0.6), 0.15],
      ]),
    }),
  repTags: [
    {
      tag: "PU_SHALLOW_DEPTH",
      dimension: "ROM",
      label: "Shallow depth",
      cue: "Lower until your chest is a fist away from the floor.",
      detail: [
        "Stopping high cuts the hardest part of the rep, so your chest and arms do less work.",
        "Going lower makes every rep count for more strength.",
      ],
      evaluate: (f) => severityAbove(f.minElbowDeg, 100, 120),
    },
    {
      tag: "PU_INCOMPLETE_LOCKOUT",
      dimension: "ROM",
      label: "Arms not fully straight at the top",
      cue: "Press all the way up until your arms are straight.",
      detail: [
        "Finishing at the top makes each rep complete and builds strength through the full range.",
        "Stopping just short of straight arms leaves part of the rep undone.",
      ],
      evaluate: (f) => severityBelow(f.maxElbowDeg, 155, null),
    },
    {
      tag: "PU_HIP_SAG",
      dimension: "CORE",
      label: "Hips sagging",
      cue: "Squeeze your glutes and brace your abs to keep one straight line from head to heels.",
      beginnerCue:
        "Squeeze your bum and tighten your stomach so your body stays in one straight line from head to heels.",
      detail: [
        "When your hips drop, your core stops doing its share and the rep gets harder to control.",
        "A straight line from head to heels keeps your core working on every rep.",
      ],
      evaluate: (f) => severityAbove(f.meanHipOffset, 0.06, 0.12),
    },
    {
      tag: "PU_HIP_PIKE",
      dimension: "CORE",
      label: "Hips piking up",
      cue: "Lower your hips so your body forms one straight line.",
      detail: [
        "Raising your hips takes work away from your chest and core.",
        "Keeping your body in one line makes the push-up work as intended.",
      ],
      evaluate: (f) => severityAbove(-f.meanHipOffset, 0.08, null),
    },
    {
      tag: "PU_RUSHED_TEMPO",
      dimension: "CORE",
      label: "Rushed reps",
      cue: "Take about a second on the way down and control the push.",
      detail: [
        "Moving too fast lets momentum do the work instead of your muscles.",
        "Slower, controlled reps build more strength than fast ones.",
      ],
      evaluate: (f) => (f.durationSec < 1.0 ? "LOW" : null),
    },
  ],
  setTags: [
    fatigueDropRule({
      feature: "minElbowDeg",
      worseWhen: "higher",
      threshold: 15,
    }),
  ],
  positives: {
    depthFeature: "minElbowDeg",
    depthStdMax: 8,
    lockoutFeature: "maxElbowDeg",
    fullRangeText: "You pressed all the way up on every rep.",
    fullRangeTags: ["PU_INCOMPLETE_LOCKOUT"],
    rushedTag: "PU_RUSHED_TEMPO",
  },
  linkedPairs: [
    {
      tags: ["PU_RUSHED_TEMPO", "PU_SHALLOW_DEPTH"],
      text: [
        "Rushing the reps also cut your depth short.",
        "Moving fast made it easy to stop before reaching full depth.",
      ],
    },
  ],
};
