import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";

import {
  calculateAge,
  getStartingBirthDate,
  getTypicalHeightAndWeight,
  type Sex,
} from "@repo/common";

import BirthDateWheels from "@src/components/body/BirthDateWheels";
import BodyFigure from "@src/components/body/BodyFigure";
import BodyNumberInput from "@src/components/body/BodyNumberInput";
import HeightRuler from "@src/components/body/HeightRuler";
import WeightDial from "@src/components/body/WeightDial";
import SegmentedControl, {
  type SegmentOption,
} from "@src/components/SegmentedControl";
import { HEIGHT_UNIT_OPTIONS, WEIGHT_UNIT_OPTIONS } from "@src/constants/units";
import { useTheme } from "@src/context/ThemeContext";
import { useUnits } from "@src/context/UnitsContext";
import type { FigurePose } from "@src/media/figureMedia";
import { spacing, typography } from "@src/theme/tokens";

const FIGURE_HEIGHT = 420;

const SEX_OPTIONS: SegmentOption<Sex>[] = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
];

const POSE_OPTIONS: SegmentOption<FigurePose>[] = [
  { value: "front", label: "Front" },
  { value: "side", label: "Side" },
  { value: "scale", label: "Scale" },
];

/** For trying the figure and the pickers until the onboarding uses them. */
const DevBodyPickers: React.FC = () => {
  const { tokens } = useTheme();
  const { heightUnit, weightUnit, chooseHeightUnit, chooseWeightUnit } =
    useUnits();
  const [sex, setSex] = useState<Sex>("MALE");
  const [pose, setPose] = useState<FigurePose>("front");
  const [birthDate, setBirthDate] = useState(() =>
    getStartingBirthDate(new Date()),
  );
  const [typical] = useState(() =>
    getTypicalHeightAndWeight(sex, calculateAge(birthDate, new Date())),
  );
  const [heightCm, setHeightCm] = useState(typical.heightCm);
  const [weightKg, setWeightKg] = useState(typical.weightKg);

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <ScrollView
      style={{ backgroundColor: tokens.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[typography.label, { color: tokens.textSecondary }]}>
        Saved as {birthDate}, {heightCm} cm, {weightKg} kg
      </Text>
      <SegmentedControl
        label="Figure"
        options={SEX_OPTIONS}
        value={sex}
        onChange={setSex}
      />
      <SegmentedControl
        label="Pose"
        options={POSE_OPTIONS}
        value={pose}
        onChange={setPose}
      />
      <View style={styles.figureAndRuler}>
        <BodyFigure
          sex={sex}
          pose={pose}
          height={FIGURE_HEIGHT}
          accessibilityLabel="Athlete"
        />
        <HeightRuler
          value={heightCm}
          unit={heightUnit}
          onChange={setHeightCm}
          height={FIGURE_HEIGHT}
        />
      </View>
      <SegmentedControl
        label="Height unit"
        options={HEIGHT_UNIT_OPTIONS}
        value={heightUnit}
        onChange={chooseHeightUnit}
      />
      <BodyNumberInput
        label="Height"
        value={heightCm}
        unit={heightUnit}
        onChange={setHeightCm}
      />
      <SegmentedControl
        label="Weight unit"
        options={WEIGHT_UNIT_OPTIONS}
        value={weightUnit}
        onChange={chooseWeightUnit}
      />
      <WeightDial value={weightKg} unit={weightUnit} onChange={setWeightKg} />
      <BodyNumberInput
        label="Weight"
        value={weightKg}
        unit={weightUnit}
        onChange={setWeightKg}
      />
      <BirthDateWheels value={birthDate} onChange={setBirthDate} />
    </ScrollView>
  );
};

export default DevBodyPickers;

const styles = StyleSheet.create({
  content: { padding: spacing.screen, gap: spacing.xl },
  figureAndRuler: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
