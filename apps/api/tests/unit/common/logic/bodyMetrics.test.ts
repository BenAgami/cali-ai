import { getBodyMetricEdit } from "@repo/common";

describe("getBodyMetricEdit", () => {
  it.for([
    ["nothing saved", null, { heightCm: null, weightKg: null }],
    [
      "an empty height that was empty when the form was filled",
      { heightCm: null, weightKg: 75 },
      { heightCm: null, weightKg: 75 },
    ],
    [
      "both values untouched",
      { heightCm: 180, weightKg: 75 },
      { heightCm: 180, weightKg: 75 },
    ],
  ] as const)("is unchanged with %s", ([_label, initial, current]) => {
    expect(getBodyMetricEdit(initial, current)).toEqual({ kind: "UNCHANGED" });
  });

  it.for([
    ["heightCm", { heightCm: null, weightKg: 80 }],
    ["weightKg", { heightCm: 181, weightKg: null }],
  ] as const)("reports a removed %s", ([field, current]) => {
    expect(getBodyMetricEdit({ heightCm: 180, weightKg: 75 }, current)).toEqual(
      { kind: "REMOVED", field },
    );
  });

  it.for([
    [
      "only the edited value",
      { heightCm: 180, weightKg: 75 },
      { heightCm: 180, weightKg: 76 },
      { weightKg: 76 },
    ],
    [
      "both edited values",
      { heightCm: 180, weightKg: 75 },
      { heightCm: 181, weightKg: 76 },
      { heightCm: 181, weightKg: 76 },
    ],
    [
      "a first value",
      null,
      { heightCm: 180, weightKg: null },
      { heightCm: 180 },
    ],
  ] as const)("returns %s", ([_label, initial, current, changes]) => {
    expect(getBodyMetricEdit(initial, current)).toEqual({
      kind: "CHANGED",
      changes,
    });
  });
});
