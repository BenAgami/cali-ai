import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { controlSize, radius, spacing, typography } from "@src/theme/tokens";

export type SegmentOption<Value extends string> = {
  value: Value;
  label: string;
};

type SegmentedControlProps<Value extends string> = {
  /** What is being chosen. Only screen readers use it. */
  label: string;
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
};

const SegmentedControl = <Value extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<Value>) => {
  const { tokens } = useTheme();

  return (
    <View
      style={[styles.container, { backgroundColor: tokens.subtleFill }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const color = isSelected ? tokens.onText : tokens.text;

        return (
          <Pressable
            key={option.value}
            style={({ pressed }) => [
              styles.segment,
              isSelected && { backgroundColor: tokens.text },
              pressed && styles.pressed,
            ]}
            onPress={() => {
              if (!isSelected) onChange(option.value);
            }}
            accessibilityRole="radio"
            accessibilityLabel={`${label}, ${option.label}`}
            accessibilityState={{ checked: isSelected }}
          >
            {isSelected && Platform.OS === "android" ? (
              <Ionicons name="checkmark" size={16} color={color} />
            ) : null}
            <Text style={[typography.segment, styles.label, { color }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export default SegmentedControl;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    minHeight: controlSize.segmentedControl,
    padding: 3,
    borderRadius: radius.segmentedControl,
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.segment,
  },
  label: { flexShrink: 1, textAlign: "center" },
  pressed: { opacity: 0.8 },
});
