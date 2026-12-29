import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { useTheme } from "@src/context/ThemeContext";
import { controlSize, typography } from "@src/theme/tokens";

type TextLinkProps = {
  label: string;
  onPress: () => void;
};

const TextLink: React.FC<TextLinkProps> = ({ label, onPress }) => {
  const { tokens } = useTheme();

  return (
    <Pressable
      style={({ pressed }) => [styles.link, pressed && styles.dimmed]}
      onPress={onPress}
      accessibilityRole="link"
    >
      <Text style={[typography.link, { color: tokens.text }]}>{label}</Text>
    </Pressable>
  );
};

export default TextLink;

const styles = StyleSheet.create({
  link: {
    minHeight: controlSize.touchTarget,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  dimmed: { opacity: 0.6 },
});
