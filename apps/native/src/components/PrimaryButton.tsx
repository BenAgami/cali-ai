import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
};

const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  label,
  onPress,
  isDisabled = false,
}) => (
  <Pressable
    style={({ pressed }) => [
      styles.button,
      (pressed || isDisabled) && styles.dimmed,
    ]}
    onPress={onPress}
    disabled={isDisabled}
    accessibilityRole="button"
  >
    <Text style={styles.label}>{label}</Text>
  </Pressable>
);

export default PrimaryButton;

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#7c3aed",
  },
  label: { color: "#ffffff", fontSize: 16, fontWeight: "600" },
  dimmed: { opacity: 0.5 },
});
