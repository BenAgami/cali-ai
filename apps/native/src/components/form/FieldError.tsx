import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { spacing, typography } from "@src/theme/tokens";

/** The error line below a single input. */
const FieldError: React.FC<{ message: string }> = ({ message }) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.row}>
      <Ionicons name="alert-circle-outline" size={18} color={tokens.error} />
      <Text
        style={[typography.fieldError, styles.text, { color: tokens.error }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
    </View>
  );
};

export default FieldError;

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.xs, marginTop: spacing.xs },
  text: { flex: 1 },
});
