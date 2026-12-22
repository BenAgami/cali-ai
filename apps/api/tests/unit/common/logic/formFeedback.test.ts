import {
  bandFromScore,
  buildUntrackableAdvice,
  FORM_VIEW_HINTS,
  UNTRACKABLE_ADVICE,
} from "@repo/common";

describe("bandFromScore", () => {
  it.for([
    [100, "EXCELLENT"],
    [90, "EXCELLENT"],
    [89, "GOOD"],
    [89.5, "EXCELLENT"],
    [75, "GOOD"],
    [74, "FAIR"],
    [60, "FAIR"],
    [59, "NEEDS_WORK"],
    [40, "NEEDS_WORK"],
    [39, "POOR"],
    [0, "POOR"],
    [-5, "POOR"],
    [120, "EXCELLENT"],
  ] as const)("maps %s to %s", ([score, band]) => {
    expect(bandFromScore(score)).toBe(band);
  });
});

describe("buildUntrackableAdvice", () => {
  it("appends the view hint after the reason advice", () => {
    expect(buildUntrackableAdvice(["WRONG_VIEW"], "push_up")).toEqual([
      UNTRACKABLE_ADVICE.WRONG_VIEW,
      FORM_VIEW_HINTS.push_up,
    ]);
  });

  it("returns one generic line when there are no reasons", () => {
    expect(buildUntrackableAdvice([], "push_up")).toEqual([
      "We couldn't analyse this recording. Try again with your whole body in view.",
    ]);
  });

  it("dedupes repeated reasons", () => {
    expect(
      buildUntrackableAdvice(["LOW_CONFIDENCE", "LOW_CONFIDENCE"], "squat"),
    ).toEqual([UNTRACKABLE_ADVICE.LOW_CONFIDENCE]);
  });
});
