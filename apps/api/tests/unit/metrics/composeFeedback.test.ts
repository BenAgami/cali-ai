import {
  composeFeedback,
  type ComposeFeedbackInput,
} from "../../../src/metrics/composeFeedback";
import { getRubric } from "../../../src/metrics/rubrics";
import type { DetectedFinding, RepMetrics } from "../../../src/metrics/types";
import { makeScoredMetrics } from "../helpers/scoredMetrics";

const pushUp = getRubric("push_up");

const rule = (tag: string) => {
  const found = pushUp.repTags.find((r) => r.tag === tag);
  if (!found) throw new Error(`no rule ${tag}`);
  return found;
};

const hipSagRule = rule("PU_HIP_SAG");

const finding = (tag: string, repNumbers: number[]): DetectedFinding => {
  const r = rule(tag);
  return {
    tag,
    dimension: r.dimension,
    severity: "MEDIUM",
    label: r.label,
    cue: r.cue,
    beginnerCue: r.beginnerCue,
    detail: r.detail,
    repNumbers,
    affectedFraction: repNumbers.length / 5,
  };
};

/** Five reps, each tagged with every correction that lists it. */
const repsFor = (corrections: DetectedFinding[]): RepMetrics[] =>
  [1, 2, 3, 4, 5].map((repNumber) => ({
    repNumber,
    startSec: repNumber,
    endSec: repNumber + 1,
    durationSec: 1.2,
    features: {},
    dimensionScores: {},
    tags: corrections
      .filter((c) => c.repNumbers.includes(repNumber))
      .map((c) => ({ tag: c.tag, severity: c.severity })),
  }));

const compose = (
  corrections: DetectedFinding[],
  overrides: Partial<ComposeFeedbackInput> = {},
  detectedTags = corrections.map((c) => c.tag),
) =>
  composeFeedback({
    metrics: makeScoredMetrics({
      reps: repsFor(corrections),
      corrections,
      detectedTags,
    }),
    experienceLevel: "INTERMEDIATE",
    previous: null,
    seed: 1,
    ...overrides,
  });

const allText = (feedback: ReturnType<typeof composeFeedback>): string =>
  [
    feedback.summary,
    ...feedback.positives.map((p) => p.text),
    ...feedback.corrections.flatMap((c) => [c.cue, c.detail]),
  ].join(" ");

describe("composeFeedback", () => {
  it("is deterministic for a seed and varies the wording across seeds", () => {
    const corrections = [finding("PU_HIP_SAG", [3, 4, 5])];

    expect(compose(corrections, { seed: 42 })).toEqual(
      compose(corrections, { seed: 42 }),
    );
    const summaries = new Set(
      Array.from(
        { length: 20 },
        (_, seed) => compose(corrections, { seed }).summary,
      ),
    );
    expect(summaries.size).toBeGreaterThan(1);
  });

  it("keeps the server's finding facts and picks one of its detail variants", () => {
    const [correction] = compose([
      finding("PU_HIP_SAG", [5, 3, 4]),
    ]).corrections;

    expect(correction).toMatchObject({
      tag: "PU_HIP_SAG",
      dimension: "CORE",
      severity: "MEDIUM",
      title: hipSagRule.label,
      cue: hipSagRule.cue,
      repNumbers: [3, 4, 5],
    });
    expect(hipSagRule.detail.some((d) => correction.detail.startsWith(d))).toBe(
      true,
    );
  });

  it("gives BEGINNER users the plain-words cue, and falls back to the cue", () => {
    const corrections = [
      finding("PU_HIP_SAG", [3, 4, 5]),
      finding("PU_SHALLOW_DEPTH", [1, 2]),
    ];

    const [hipSag, depth] = compose(corrections, {
      experienceLevel: "BEGINNER",
    }).corrections;

    expect(hipSag.cue).toBe(hipSagRule.beginnerCue);
    expect(depth.cue).toBe(rule("PU_SHALLOW_DEPTH").cue);
  });

  it("gives users without a level the plain-words cue too", () => {
    const [hipSag] = compose([finding("PU_HIP_SAG", [3, 4, 5])], {
      experienceLevel: null,
    }).corrections;

    expect(hipSag.cue).toBe(hipSagRule.beginnerCue);
  });

  describe("linking findings", () => {
    it("links a rubric pair when the other finding was detected but not selected", () => {
      const [pair] = pushUp.linkedPairs;
      const [rushed] = compose([finding("PU_RUSHED_TEMPO", [1, 2, 3])], {}, [
        "PU_RUSHED_TEMPO",
        "PU_SHALLOW_DEPTH",
      ]).corrections;

      expect(pair.text.some((text) => rushed.detail.includes(text))).toBe(true);
    });

    it("links two corrections on mostly the same reps, once", () => {
      const [hipSag, depth] = compose([
        finding("PU_HIP_SAG", [1, 2, 3]),
        finding("PU_SHALLOW_DEPTH", [2, 3]),
      ]).corrections;

      expect(hipSag.detail).toContain(
        "On reps 2 and 3, this came together with shallow depth.",
      );
      expect(depth.detail).not.toContain("came together");
    });

    it("does not link corrections that share too few reps", () => {
      const [hipSag] = compose([
        finding("PU_HIP_SAG", [1, 2, 3]),
        finding("PU_SHALLOW_DEPTH", [3, 4, 5]),
      ]).corrections;

      expect(hipSag.detail).not.toContain("came together");
    });

    it("prefers a rubric pair over the same-reps link", () => {
      const [pair] = pushUp.linkedPairs;
      const [rushed] = compose([
        finding("PU_RUSHED_TEMPO", [1, 2]),
        finding("PU_SHALLOW_DEPTH", [1, 2]),
      ]).corrections;

      expect(pair.text.some((text) => rushed.detail.includes(text))).toBe(true);
      expect(rushed.detail).not.toContain("came together");
    });

    it("links a finding confined to the last third of the set to fatigue", () => {
      const late = compose([finding("PU_HIP_SAG", [4, 5])]).corrections[0];
      const early = compose([finding("PU_HIP_SAG", [1, 2])]).corrections[0];

      expect(late.detail).toMatch(/tired/);
      expect(early.detail).not.toMatch(/tired/);
    });
  });

  describe("comparing with the previous set", () => {
    const hipSag = [finding("PU_HIP_SAG", [3, 4, 5])];

    it("says nothing about last time without a previous set", () => {
      expect(allText(compose(hipSag))).not.toMatch(/last (time|set)/);
    });

    it("reports an improvement in the detail and the summary", () => {
      const feedback = compose(hipSag, {
        previous: { repCount: 5, tagCounts: { PU_HIP_SAG: 5 } },
      });

      expect(feedback.corrections[0].detail).toContain(
        "That's 3 of 5 reps, down from 5 of 5 last time.",
      );
      expect(feedback.summary).toContain("progress since your last set");
    });

    it("reports a regression in the detail and the summary", () => {
      const feedback = compose(hipSag, {
        previous: { repCount: 4, tagCounts: {} },
      });

      expect(feedback.corrections[0].detail).toContain(
        "That's 3 of 5 reps, up from 0 of 4 last time.",
      );
      expect(feedback.summary).toContain(
        "more reps needed work than last time",
      );
    });

    it("ignores a small change", () => {
      const feedback = compose(hipSag, {
        previous: { repCount: 5, tagCounts: { PU_HIP_SAG: 4 } },
      });

      expect(allText(feedback)).not.toMatch(/last time/);
    });

    it("leads the positives with a finding the previous set had and this one doesn't", () => {
      const feedback = compose([], {
        previous: { repCount: 5, tagCounts: { PU_HIP_PIKE: 3 } },
      });

      expect(feedback.positives[0].text.toLowerCase()).toContain(
        "hips piking up",
      );
      expect(feedback.positives.length).toBeLessThanOrEqual(3);
      expect(feedback.summary).toContain("you fixed what held you back");
    });

    it("does not call a finding fixed while some reps still show it", () => {
      const feedback = compose([], {
        metrics: makeScoredMetrics({
          reps: repsFor([finding("PU_HIP_PIKE", [5])]),
          corrections: [],
          detectedTags: [],
        }),
        previous: { repCount: 5, tagCounts: { PU_HIP_PIKE: 3 } },
      });

      expect(allText(feedback).toLowerCase()).not.toContain("hips piking up");
    });
  });

  describe("summary for a set with no corrections", () => {
    it("praises a strong set", () => {
      const { summary } = compose([], {
        metrics: makeScoredMetrics({
          band: "GOOD",
          corrections: [],
          detectedTags: [],
        }),
      });

      expect(summary).toMatch(/nothing to fix|held up/);
    });

    it("encourages practice on a weak set instead of praising it", () => {
      const { summary } = compose([], {
        metrics: makeScoredMetrics({
          band: "POOR",
          corrections: [],
          detectedTags: [],
        }),
      });

      expect(summary).toMatch(/practi[cs]e/);
      expect(summary).not.toMatch(/nothing to fix/);
    });
  });

  it("names the reps of the top correction, or every rep", () => {
    const summaries = (repNumbers: number[]) =>
      Array.from(
        { length: 20 },
        (_, seed) =>
          compose([finding("PU_HIP_SAG", repNumbers)], { seed }).summary,
      ).join(" ");

    expect(summaries([3, 4, 5])).toContain("on reps 3, 4 and 5,");
    expect(summaries([1, 2, 3, 4, 5])).toContain("on every rep,");
  });
});
