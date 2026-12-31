import { getAboutYouSteps } from "@repo/common";

describe("getAboutYouSteps", () => {
  it.for([
    ["nothing saved", null, ["SEX", "BIRTH_DATE", "HEIGHT", "WEIGHT"]],
    [
      "only a height",
      { heightCm: 180, weightKg: null },
      ["SEX", "BIRTH_DATE", "WEIGHT"],
    ],
    [
      "only a weight",
      { heightCm: null, weightKg: 75 },
      ["SEX", "BIRTH_DATE", "HEIGHT"],
    ],
    ["both saved", { heightCm: 180, weightKg: 75 }, ["SEX", "BIRTH_DATE"]],
  ] as const)("with %s", ([_label, bodyMetric, expected]) => {
    expect(getAboutYouSteps(bodyMetric)).toEqual(expected);
  });
});
