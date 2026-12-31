import { getTypicalHeightAndWeight } from "@repo/common";

describe("getTypicalHeightAndWeight", () => {
  it.for([
    ["MALE", 30, { heightCm: 178, weightKg: 76 }],
    ["FEMALE", 30, { heightCm: 166, weightKg: 61 }],
    ["MALE", 18, { heightCm: 178, weightKg: 76 }],
    ["MALE", 17, { heightCm: 176, weightKg: 69 }],
    ["MALE", 16, { heightCm: 173, weightKg: 61 }],
    ["FEMALE", 16, { heightCm: 162, weightKg: 54 }],
  ] as const)("starts %s at %d", ([sex, age, expected]) => {
    expect(getTypicalHeightAndWeight(sex, age)).toEqual(expected);
  });

  it("starts in the middle of both without a sex", () => {
    expect(getTypicalHeightAndWeight(null, 30)).toEqual({
      heightCm: 172,
      weightKg: 69,
    });
  });
});
