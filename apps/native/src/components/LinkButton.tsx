import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

type LinkButtonProps = {
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
};

const LinkButton: React.FC<LinkButtonProps> = ({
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

export default LinkButton;

const styles = StyleSheet.create({
  button: { paddingVertical: 12, alignItems: "center" },
  label: { color: "#d8b4fe", fontSize: 14, fontWeight: "500" },
  dimmed: { opacity: 0.5 },
});
