import { getPickerGlide } from "@repo/common";

const RELEASE = {
  position: 178.4,
  velocity: 0,
  momentumMs: 170,
  pixelsPerMark: 9,
  min: 100,
  max: 250,
};

describe("getPickerGlide", () => {
  it("snaps to the nearest mark after a drag", () => {
    expect(getPickerGlide(RELEASE).mark).toBe(178);
    expect(getPickerGlide({ ...RELEASE, position: 178.6 }).mark).toBe(179);
  });

  it("carries on in the direction of a flick", () => {
    expect(getPickerGlide({ ...RELEASE, velocity: 0.1 }).mark).toBe(195);
    expect(getPickerGlide({ ...RELEASE, velocity: -0.1 }).mark).toBe(161);
  });

  it.for([
    [5, 250],
    [-5, 100],
  ] as const)("stops at the end with a speed of %d", ([velocity, mark]) => {
    expect(getPickerGlide({ ...RELEASE, velocity }).mark).toBe(mark);
  });

  it("takes longer for a longer way, up to a limit", () => {
    const near = getPickerGlide(RELEASE);
    const far = getPickerGlide({ ...RELEASE, velocity: 0.1 });
    const farthest = getPickerGlide({ ...RELEASE, velocity: 5 });

    expect(near.durationMs).toBeGreaterThanOrEqual(180);
    expect(far.durationMs).toBeGreaterThan(near.durationMs);
    expect(farthest.durationMs).toBe(900);
  });
});
