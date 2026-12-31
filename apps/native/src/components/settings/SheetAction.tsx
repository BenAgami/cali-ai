import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { controlSize, radius, typography } from "@src/theme/tokens";

type SheetActionProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  isMain?: boolean;
  isDisabled: boolean;
  isLoading?: boolean;
};

/** One of the choices in a sheet that asks for confirmation. */
const SheetAction: React.FC<SheetActionProps> = ({
  icon,
  label,
  onPress,
  isMain = false,
  isDisabled,
  isLoading = false,
}) => {
  const { tokens } = useTheme();
  const color = isMain ? tokens.onText : tokens.text;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: isMain ? tokens.text : tokens.subtleFill },
        (pressed || isDisabled) && styles.dimmed,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
    >
      {isLoading ? (
        <ActivityIndicator size={22} color={color} />
      ) : (
        <Ionicons name={icon} size={22} color={color} />
      )}
      <Text style={[typography.rowTitle, styles.label, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
};

export default SheetAction;

const styles = StyleSheet.create({
  action: {
    minHeight: controlSize.sheetAction,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.button,
  },
  label: { flex: 1 },
  dimmed: { opacity: 0.8 },
});
