import { distance, median, linearScore } from "../geometry";
import {
  DEFAULT_SEGMENTATION,
  combine,
  definedScores,
  fatigueDropRule,
  frameAngle,
  jointPoint,
  lockoutFrames,
  leanAt,
  maxOf,
  minOf,
  repFrames,
  requireSide,
  severityAbove,
  severityBelow,
  sideIndices,
} from "./shared";
import type { ExerciseRubric } from "./types";

// 05-RUBRICS sections 3, 4, 5, 6 and 8 (dip)
export const dipRubric: ExerciseRubric = {
  exerciseCode: "dip",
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
    const elbows = frames.map((frame) =>
      frameAngle(series, frame, joints.shoulder, joints.elbow, joints.wrist),
    );
    const hipX: number[] = [];
    const torsos: number[] = [];
    for (const frame of frames) {
      const hip = jointPoint(series, frame, joints.hip);
      const shoulder = jointPoint(series, frame, joints.shoulder);
      if (hip) hipX.push(hip[0]);
      if (hip && shoulder) torsos.push(distance(shoulder, hip));
    }
    const torso = median(torsos);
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
      trunkLeanDeg: leanAt(
        series,
        rep.extremeIndex,
        joints.hip,
        joints.shoulder,
      ),
      hipSwayRatio:
        hipX.length > 0 && torso > 0
          ? (Math.max(...hipX) - Math.min(...hipX)) / torso
          : Number.NaN,
      durationSec: rep.durationSec,
    };
  },
  scoreRep: (f) =>
    definedScores({
      ROM: combine([
        [linearScore(f.minElbowDeg, 95, 130), 1],
        [linearScore(f.maxElbowDeg, 165, 140), 1],
      ]),
      CORE: combine([
        [linearScore(f.trunkLeanDeg, 30, 60), 0.6],
        [linearScore(f.hipSwayRatio, 0.1, 0.35), 0.4],
      ]),
    }),
  repTags: [
    {
      tag: "DIP_SHALLOW_DEPTH",
      dimension: "ROM",
      label: "Shallow depth",
      cue: "Lower until your upper arms are about parallel to the floor.",
      detail: [
        "Stopping high skips the deepest part of the rep, where your chest and arms work hardest.",
        "Reaching parallel makes each rep a full one.",
      ],
      evaluate: (f) => severityAbove(f.minElbowDeg, 110, 125),
    },
    {
      // Advisory only: never escalates past LOW (user decision pending, 05-RUBRICS 12).
      tag: "DIP_EXCESSIVE_DEPTH",
      dimension: "ROM",
      label: "Going very deep",
      cue: "Stop around upper arms parallel to the floor unless you've built up to deeper dips.",
      detail: [
        "Going much deeper than parallel is a big jump in difficulty if you haven't built up to it.",
        "Parallel is deep enough to get the full benefit of each rep.",
      ],
      evaluate: (f) => (f.minElbowDeg < 70 ? "LOW" : null),
    },
    {
      tag: "DIP_INCOMPLETE_LOCKOUT",
      dimension: "ROM",
      label: "Arms not fully straight at the top",
      cue: "Press up until your arms are straight.",
      detail: [
        "Finishing at the top makes each rep complete.",
        "Stopping just short of straight arms leaves part of the rep undone.",
      ],
      evaluate: (f) => severityBelow(f.maxElbowDeg, 155, null),
    },
    {
      tag: "DIP_EXCESSIVE_LEAN",
      dimension: "CORE",
      label: "Leaning far forward",
      cue: "Keep your chest more upright as you lower.",
      detail: [
        "Leaning far forward shifts the work away from your arms.",
        "A more upright body keeps the dip working the way it should.",
      ],
      evaluate: (f) => severityAbove(f.trunkLeanDeg, 45, null),
    },
    {
      tag: "DIP_SWING",
      dimension: "CORE",
      label: "Swinging",
      cue: "Keep your legs still and move only up and down.",
      detail: [
        "Swinging adds momentum, so your muscles do less of the work.",
        "A still body keeps every rep controlled.",
      ],
      evaluate: (f) => severityAbove(f.hipSwayRatio, 0.25, null),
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
    fullRangeTags: ["DIP_INCOMPLETE_LOCKOUT"],
    rushedTag: null,
  },
  linkedPairs: [
    {
      tags: ["DIP_SWING", "DIP_EXCESSIVE_LEAN"],
      text: [
        "Swinging and leaning forward often go together, so keeping your legs still helps you stay upright.",
      ],
    },
  ],
};
