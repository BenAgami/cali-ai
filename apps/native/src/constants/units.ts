import type { HeightUnit, WeightUnit } from "@repo/common";

import type { SegmentOption } from "@src/components/SegmentedControl";

export const HEIGHT_UNIT_OPTIONS: SegmentOption<HeightUnit>[] = [
  { value: "cm", label: "cm" },
  { value: "ft", label: "ft and in" },
];

export const WEIGHT_UNIT_OPTIONS: SegmentOption<WeightUnit>[] = [
  { value: "kg", label: "kg" },
  { value: "lb", label: "lb" },
];
