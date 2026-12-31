import type { Sex } from "../schemas/user";

type HeightAndWeight = { heightCm: number; weightKg: number };

const ADULT_AGE = 18;

const TYPICAL: Record<Sex, { at16: HeightAndWeight; adult: HeightAndWeight }> =
  {
    MALE: {
      at16: { heightCm: 173, weightKg: 61 },
      adult: { heightCm: 178, weightKg: 76 },
    },
    FEMALE: {
      at16: { heightCm: 162, weightKg: 54 },
      adult: { heightCm: 166, weightKg: 61 },
    },
  };

const getMiddle = (
  a: HeightAndWeight,
  b: HeightAndWeight,
): HeightAndWeight => ({
  heightCm: Math.round((a.heightCm + b.heightCm) / 2),
  weightKg: Math.round((a.weightKg + b.weightKg) / 2),
});

const getTypicalForSex = (sex: Sex, age: number): HeightAndWeight => {
  const { at16, adult } = TYPICAL[sex];
  if (age >= ADULT_AGE) return adult;
  return age === ADULT_AGE - 1 ? getMiddle(at16, adult) : at16;
};

/**
 * Where the height and weight pickers start, so most people don't have to go
 * far. Without a sex it is the middle of both.
 */
export const getTypicalHeightAndWeight = (
  sex: Sex | null,
  age: number,
): HeightAndWeight =>
  sex === null
    ? getMiddle(getTypicalForSex("MALE", age), getTypicalForSex("FEMALE", age))
    : getTypicalForSex(sex, age);
