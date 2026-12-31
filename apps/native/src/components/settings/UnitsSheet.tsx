import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { type BodyMetric, formatHeight, formatWeight } from "@repo/common";

import BottomSheet from "@src/components/BottomSheet";
import SegmentedControl from "@src/components/SegmentedControl";
import { HEIGHT_UNIT_OPTIONS, WEIGHT_UNIT_OPTIONS } from "@src/constants/units";
import { useTheme } from "@src/context/ThemeContext";
import { useUnits } from "@src/context/UnitsContext";
import { typography } from "@src/theme/tokens";

type UnitSettingProps = {
  title: string;
  /** What the user's own value looks like in the chosen unit. */
  example: string | null;
  children: React.ReactNode;
};

const UnitSetting: React.FC<UnitSettingProps> = ({
  title,
  example,
  children,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.setting}>
      <View style={styles.heading}>
        <Text style={[typography.rowTitle, { color: tokens.text }]}>
          {title}
        </Text>
        <Text style={[typography.rowValue, { color: tokens.textSecondary }]}>
          {example}
        </Text>
      </View>
      {children}
    </View>
  );
};

type UnitsSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  bodyMetric?: BodyMetric | null;
};

const UnitsSheet: React.FC<UnitsSheetProps> = ({
  isOpen,
  onClose,
  bodyMetric,
}) => {
  const { heightUnit, weightUnit, chooseHeightUnit, chooseWeightUnit } =
    useUnits();
  const heightCm = bodyMetric?.heightCm ?? null;
  const weightKg = bodyMetric?.weightKg ?? null;

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Units">
      <UnitSetting
        title="Height"
        example={heightCm === null ? null : formatHeight(heightCm, heightUnit)}
      >
        <SegmentedControl
          label="Height"
          options={HEIGHT_UNIT_OPTIONS}
          value={heightUnit}
          onChange={chooseHeightUnit}
        />
      </UnitSetting>
      <UnitSetting
        title="Weight"
        example={weightKg === null ? null : formatWeight(weightKg, weightUnit)}
      >
        <SegmentedControl
          label="Weight"
          options={WEIGHT_UNIT_OPTIONS}
          value={weightUnit}
          onChange={chooseWeightUnit}
        />
      </UnitSetting>
    </BottomSheet>
  );
};

export default UnitsSheet;

const styles = StyleSheet.create({
  setting: { marginTop: 18, gap: 9 },
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
});
