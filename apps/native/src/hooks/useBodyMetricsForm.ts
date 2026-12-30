import { useEffect, useRef, useState } from "react";

import {
  bodyMetricInputSchema,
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

type InitialMetrics = { heightCm: number; weightKg: number } | null;

export type BodyMetricsValidation =
  | { isValid: true; data: BodyMetricInput }
  | { isValid: false; message: string };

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

  const isEmpty = heightCm === null && weightKg === null;

  const validate = (): BodyMetricsValidation => {
    if (isEmpty) {
      return { isValid: false, message: "Enter your height and weight" };
    }
    if (heightCm === null || weightKg === null) {
      return { isValid: false, message: "Enter both height and weight" };
    }
    const parsed = bodyMetricInputSchema.safeParse({ heightCm, weightKg });
    if (!parsed.success) {
      return {
        isValid: false,
        message:
          "Height must be 100-250 cm (3'4\"-8'2\") and weight 30-300 kg (66-661 lb)",
      };
    }
    return { isValid: true, data: parsed.data };
  };

  const isChangedFrom = (base: InitialMetrics): boolean => {
    if (!base) return !isEmpty;
    return heightCm !== base.heightCm || weightKg !== base.weightKg;
  };

  return {
    fields: { ...heightFields, ...weightFields },
    isEmpty,
    setField,
    validate,
    isChangedFrom,
  };
};

export type BodyMetricsFormState = ReturnType<typeof useBodyMetricsForm>;
