import {
  cmToFeetInches,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  getDefaultUnits,
  kgToLb,
  lbToKg,
  roundToTenth,
} from "@repo/common";

describe("getDefaultUnits", () => {
  it.for(["en-US", "es-Latn-US", "en_LR", "my-MM"])(
    "uses feet and pounds for %s",
    (locale) => {
      expect(getDefaultUnits(locale)).toEqual({
        heightUnit: "ft",
        weightUnit: "lb",
      });
    },
  );

  it.for(["en-GB", "he-IL", "de-DE", "en", ""])(
    "uses centimeters and kilograms for %j",
    (locale) => {
      expect(getDefaultUnits(locale)).toEqual({
        heightUnit: "cm",
        weightUnit: "kg",
      });
    },
  );
});

describe("height and weight conversion", () => {
  it.for([
    [178, { feet: 5, inches: 10 }],
    [182.8, { feet: 6, inches: 0 }],
    [100, { feet: 3, inches: 3 }],
  ] as const)("shows %d cm in feet and inches", ([cm, expected]) => {
    expect(cmToFeetInches(cm)).toEqual(expected);
  });

  it("returns every whole inch it is given", () => {
    for (let inches = 40; inches <= 98; inches += 1) {
      const cm = roundToTenth(feetInchesToCm(0, inches));
      const shown = cmToFeetInches(cm);

      expect(shown.feet * 12 + shown.inches).toBe(inches);
    }
  });

  it("shows every whole pound again after it was stored in kilograms", () => {
    for (let lb = 67; lb <= 661; lb += 1) {
      expect(Math.round(kgToLb(roundToTenth(lbToKg(lb))))).toBe(lb);
    }
  });
});

describe("formatHeight and formatWeight", () => {
  it("words a height", () => {
    expect(formatHeight(178, "cm")).toBe("178 cm");
    expect(formatHeight(177.8, "cm")).toBe("177.8 cm");
    expect(formatHeight(178, "ft")).toBe("5'10\"");
  });

  it("words a weight", () => {
    expect(formatWeight(72.4, "kg")).toBe("72.4 kg");
    expect(formatWeight(72.4, "lb")).toBe("160 lb");
  });
});
