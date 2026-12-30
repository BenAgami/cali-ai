import React from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import SegmentedControl from "@src/components/SegmentedControl";
import { HEIGHT_UNIT_OPTIONS, WEIGHT_UNIT_OPTIONS } from "@src/constants/units";
import { useTheme } from "@src/context/ThemeContext";
import { useUnits } from "@src/context/UnitsContext";
import type {
  BodyMetricsField,
  BodyMetricsFormState,
} from "@src/hooks/useBodyMetricsForm";

interface BodyMetricsFormProps {
  form: BodyMetricsFormState;
}

const BodyMetricsForm: React.FC<BodyMetricsFormProps> = ({ form }) => {
  const { colors } = useTheme();
  const { heightUnit, weightUnit, chooseHeightUnit, chooseWeightUnit } =
    useUnits();
  const { fields, setField } = form;

  const renderInput = (
    field: BodyMetricsField,
    label: string,
    keyboardType: "decimal-pad" | "number-pad" = "decimal-pad",
  ) => (
    <TextInput
      style={[
        styles.input,
        {
          backgroundColor: colors.surface,
          color: colors.text,
          borderColor: colors.text + "33",
        },
      ]}
      value={fields[field]}
      onChangeText={(text) => setField(field, text)}
      keyboardType={keyboardType}
      placeholder={label}
      placeholderTextColor={colors.text + "66"}
      accessibilityLabel={label}
      maxLength={6}
    />
  );

  return (
    <View>
      <Text style={[styles.label, { color: colors.text }]}>Height</Text>
      <SegmentedControl
        label="Height unit"
        options={HEIGHT_UNIT_OPTIONS}
        value={heightUnit}
        onChange={chooseHeightUnit}
      />
      <View style={styles.row}>
        {heightUnit === "cm" ? (
          renderInput("heightCm", "Height in centimeters")
        ) : (
          <>
            {renderInput("heightFt", "Height feet", "number-pad")}
            <Text style={[styles.unit, { color: colors.text }]}>ft</Text>
            {renderInput("heightIn", "Height inches")}
            <Text style={[styles.unit, { color: colors.text }]}>in</Text>
          </>
        )}
      </View>

      <Text style={[styles.label, { color: colors.text }]}>Weight</Text>
      <SegmentedControl
        label="Weight unit"
        options={WEIGHT_UNIT_OPTIONS}
        value={weightUnit}
        onChange={chooseWeightUnit}
      />
      <View style={styles.row}>
        {weightUnit === "kg"
          ? renderInput("weightKg", "Weight in kilograms")
          : renderInput("weightLb", "Weight in pounds")}
      </View>
    </View>
  );
};

export default BodyMetricsForm;

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", marginTop: 14, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  unit: { fontSize: 14, opacity: 0.7 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
});
