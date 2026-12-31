import { useEffect, useRef, useState } from "react";

import {
  bodyMetricInputSchema,
  type BodyMetric,
  type BodyMetricInput,
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
  roundToTenth,
} from "@repo/common";

type HeightFields = Record<"heightCm" | "heightFt" | "heightIn", string>;
type WeightFields = Record<"weightKg" | "weightLb", string>;

export type BodyMetricsField = keyof HeightFields | keyof WeightFields;

type InitialMetrics = Pick<BodyMetric, "heightCm" | "weightKg"> | null;

export type BodyMetricsValidation =
  | { isValid: true; data: BodyMetricInput }
  | { isValid: false; message: string };

/** Null data means that there is nothing new to save. */
export type BodyMetricsEditValidation =
  | { isValid: true; data: BodyMetricInput | null }
  | { isValid: false; message: string };

const RANGE_MESSAGE =
  "Height must be 100-250 cm (3'4\"-8'2\") and weight 30-300 kg (66-661 lb)";

const hasText = (fields: Record<string, string>): boolean =>
  Object.values(fields).some((text) => text.trim() !== "");

const parseNumber = (text: string): number | null => {
  if (text.trim() === "") return null;
  const n = Number(text.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

const toHeightFields = (cm: number | null): HeightFields => {
  if (cm === null) return { heightCm: "", heightFt: "", heightIn: "" };
  const { feet, inches } = cmToFeetInches(cm);
  return {
    heightCm: String(roundToTenth(cm)),
    heightFt: String(feet),
    heightIn: String(inches),
  };
};

const toWeightFields = (kg: number | null): WeightFields => ({
  weightKg: kg === null ? "" : String(roundToTenth(kg)),
  weightLb: kg === null ? "" : String(roundToTenth(kgToLb(kg))),
});

const parseFeetInches = (fields: HeightFields): number | null => {
  if (fields.heightFt.trim() === "" && fields.heightIn.trim() === "") {
    return null;
  }
  return roundToTenth(
    feetInchesToCm(
      parseNumber(fields.heightFt) ?? 0,
      parseNumber(fields.heightIn) ?? 0,
    ),
  );
};

/**
 * Keeps each value in cm or kg beside its text in every unit. Typing in one
 * unit fills in the other, so changing units never changes the value.
 */
export const useBodyMetricsForm = (initial: InitialMetrics) => {
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [heightFields, setHeightFields] = useState(() => toHeightFields(null));
  const [weightFields, setWeightFields] = useState(() => toWeightFields(null));
  const seededRef = useRef(false);

  useEffect(() => {
    if (!initial || seededRef.current) return;
    seededRef.current = true;
    setHeightCm(initial.heightCm);
    setWeightKg(initial.weightKg);
    setHeightFields(toHeightFields(initial.heightCm));
    setWeightFields(toWeightFields(initial.weightKg));
  }, [initial]);

  const setField = (field: BodyMetricsField, text: string) => {
    switch (field) {
      case "heightCm": {
        const typed = parseNumber(text);
        const cm = typed === null ? null : roundToTenth(typed);
        setHeightCm(cm);
        setHeightFields({ ...toHeightFields(cm), heightCm: text });
        return;
      }
      case "heightFt":
      case "heightIn": {
        const typed = { ...heightFields, [field]: text };
        const cm = parseFeetInches(typed);
        setHeightCm(cm);
        setHeightFields({ ...typed, heightCm: toHeightFields(cm).heightCm });
        return;
      }
      case "weightKg":
      case "weightLb": {
        const typed = parseNumber(text);
        const kg =
          typed === null
            ? null
            : roundToTenth(field === "weightKg" ? typed : lbToKg(typed));
        setWeightKg(kg);
        setWeightFields({ ...toWeightFields(kg), [field]: text });
      }
    }
  };

  /** For forms that need both values. */
  const validate = (): BodyMetricsValidation => {
    if (heightCm === null && weightKg === null) {
      return { isValid: false, message: "Enter your height and weight" };
    }
    if (heightCm === null || weightKg === null) {
      return { isValid: false, message: "Enter both height and weight" };
    }
    const parsed = bodyMetricInputSchema.safeParse({ heightCm, weightKg });
    if (!parsed.success) {
      return { isValid: false, message: RANGE_MESSAGE };
    }
    return { isValid: true, data: parsed.data };
  };

  /**
   * For editing, where one value is enough. The API can't clear a saved value,
   * so emptying its field is an error.
   */
  const validateEdit = (saved: InitialMetrics): BodyMetricsEditValidation => {
    const savedHeightCm = saved?.heightCm ?? null;
    const savedWeightKg = saved?.weightKg ?? null;

    if (
      (heightCm === null && hasText(heightFields)) ||
      (weightKg === null && hasText(weightFields))
    ) {
      return { isValid: false, message: RANGE_MESSAGE };
    }
    if (heightCm === null && savedHeightCm !== null) {
      return {
        isValid: false,
        message: "Your height can't be removed. Enter a new one.",
      };
    }
    if (weightKg === null && savedWeightKg !== null) {
      return {
        isValid: false,
        message: "Your weight can't be removed. Enter a new one.",
      };
    }
    if (heightCm === savedHeightCm && weightKg === savedWeightKg) {
      return { isValid: true, data: null };
    }

    const parsed = bodyMetricInputSchema.safeParse({
      ...(heightCm !== null && { heightCm }),
      ...(weightKg !== null && { weightKg }),
    });
    return parsed.success
      ? { isValid: true, data: parsed.data }
      : { isValid: false, message: RANGE_MESSAGE };
  };

  return {
    fields: { ...heightFields, ...weightFields },
    setField,
    validate,
    validateEdit,
  };
};

export type BodyMetricsFormState = ReturnType<typeof useBodyMetricsForm>;
