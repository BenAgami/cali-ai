import React, { useLayoutEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  type BirthDateParts,
  getBirthYearRange,
  getDaysInMonth,
  toBirthDate,
  toBirthDateParts,
} from "@repo/common";

import Wheel, { WHEEL_HEIGHT } from "@src/components/body/Wheel";
import { MONTHS } from "@src/constants/bodyPickers";
import { useTheme } from "@src/context/ThemeContext";
import { controlSize, radius, spacing } from "@src/theme/tokens";

const EDGE_HEIGHT = 24;

type BirthDateWheelsProps = {
  /** "YYYY-MM-DD". */
  value: string;
  /** Called only when the user picks, also when they tap the shown date. */
  onChange: (birthDate: string) => void;
};

const BirthDateWheels: React.FC<BirthDateWheelsProps> = ({
  value,
  onChange,
}) => {
  const { tokens } = useTheme();
  const [years] = useState(() => getBirthYearRange(new Date()));
  const parts = toBirthDateParts(value);
  const pickedDay = useRef(parts.day);
  // Two wheels can report before the next render, and both picks must count.
  const latestDate = useRef(value);

  useLayoutEffect(() => {
    latestDate.current = value;
  }, [value]);

  const change = (changed: Partial<BirthDateParts>) => {
    const latest = toBirthDateParts(latestDate.current);
    // Going from 31 January past February to March gives the 31st back.
    const isPickedDayShown =
      toBirthDate({ ...latest, day: pickedDay.current }) === latestDate.current;
    const day = isPickedDayShown ? pickedDay.current : latest.day;
    latestDate.current = toBirthDate({ ...latest, day, ...changed });
    onChange(latestDate.current);
  };

  return (
    <View style={styles.wheels}>
      <View style={[styles.band, { backgroundColor: tokens.subtleFill }]}>
        <View style={[styles.edge, { backgroundColor: tokens.accent }]} />
        <View style={[styles.edge, { backgroundColor: tokens.accent }]} />
      </View>
      <View style={styles.day}>
        <Wheel
          label="Day"
          value={parts.day}
          min={1}
          max={getDaysInMonth(parts.year, parts.month)}
          onChange={(day) => {
            change({ day });
            pickedDay.current = day;
          }}
        />
      </View>
      <View style={styles.month}>
        <Wheel
          label="Month"
          value={parts.month}
          min={1}
          max={MONTHS.length}
          onChange={(month) => change({ month })}
          format={(month) => MONTHS[month - 1] ?? ""}
        />
      </View>
      <View style={styles.year}>
        <Wheel
          label="Year"
          value={parts.year}
          {...years}
          onChange={(year) => change({ year })}
        />
      </View>
    </View>
  );
};

export default BirthDateWheels;

const styles = StyleSheet.create({
  wheels: {
    flexDirection: "row",
    height: WHEEL_HEIGHT,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
  },
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    top: (WHEEL_HEIGHT - controlSize.segmentedControl) / 2,
    height: controlSize.segmentedControl,
    borderRadius: radius.field,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  edge: { width: 4, height: EDGE_HEIGHT, borderRadius: 2 },
  day: { width: 62 },
  month: { flex: 1 },
  year: { width: 86 },
});
