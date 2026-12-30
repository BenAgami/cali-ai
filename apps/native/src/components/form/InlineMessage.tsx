import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { radius, spacing, typography } from "@src/theme/tokens";

type InlineMessageProps = {
  message: string;
  /** `info` is for news that isn't the user's mistake, such as being offline. */
  tone?: "error" | "info";
};

/** A message about the whole form, such as a rejected login. */
const InlineMessage: React.FC<InlineMessageProps> = ({
  message,
  tone = "error",
}) => {
  const { tokens } = useTheme();
  const isError = tone === "error";
  const color = isError ? tokens.onErrorMessage : tokens.onInfoMessage;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isError ? tokens.errorMessage : tokens.infoMessage,
        },
      ]}
    >
      <Ionicons name="alert-circle-outline" size={20} color={color} />
      <Text
        style={[typography.message, styles.text, { color }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
    </View>
  );
};

export default InlineMessage;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.message,
  },
  text: { flex: 1 },
});
