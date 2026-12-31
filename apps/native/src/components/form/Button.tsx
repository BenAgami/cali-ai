import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { useTheme } from "@src/context/ThemeContext";
import {
  type ColorTokens,
  controlSize,
  radius,
  spacing,
  typography,
} from "@src/theme/tokens";

type ButtonVariant = "primary" | "danger" | "secondary";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  isDisabled?: boolean;
  /** Looks unavailable, but a tap still says what is missing. */
  isDimmed?: boolean;
  isLoading?: boolean;
  /** Replaces the label while loading. */
  loadingLabel?: string;
  icon?: React.ReactNode;
  /** Shows only the icon. Screen readers still read the label. */
  isLabelHidden?: boolean;
};

const getVariantStyle = (variant: ButtonVariant, tokens: ColorTokens) => {
  switch (variant) {
    case "primary":
      return {
        container: {
          backgroundColor: tokens.accent,
          boxShadow: tokens.accentButtonShadow,
        },
        textColor: tokens.onAccent,
      };
    case "danger":
      return {
        container: { backgroundColor: tokens.danger },
        textColor: tokens.onDanger,
      };
    case "secondary":
      return {
        container: {
          backgroundColor: tokens.secondaryButton,
          borderWidth: 1,
          borderColor: tokens.secondaryButtonBorder,
        },
        textColor: tokens.text,
      };
  }
};

const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = "primary",
  isDisabled = false,
  isDimmed = false,
  isLoading = false,
  loadingLabel = label,
  icon,
  isLabelHidden = false,
}) => {
  const { tokens } = useTheme();
  const { container, textColor } = isDisabled
    ? {
        container: { backgroundColor: tokens.disabledButton },
        textColor: tokens.onDisabledButton,
      }
    : getVariantStyle(variant, tokens);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        container,
        isLoading && styles.flat,
        (pressed || isLoading) && styles.dimmed,
        isDimmed && styles.unavailable,
      ]}
      onPress={onPress}
      disabled={isDisabled || isLoading}
      accessibilityRole="button"
      accessibilityLabel={isLoading ? loadingLabel : label}
      accessibilityState={{
        disabled: isDisabled || isLoading,
        busy: isLoading,
      }}
    >
      {isLoading ? <ActivityIndicator size={20} color={textColor} /> : icon}
      {isLabelHidden ? null : (
        <Text
          style={[
            variant === "secondary"
              ? typography.buttonSecondary
              : typography.button,
            styles.label,
            { color: textColor },
          ]}
        >
          {isLoading ? loadingLabel : label}
        </Text>
      )}
    </Pressable>
  );
};

export default Button;

const styles = StyleSheet.create({
  button: {
    minHeight: controlSize.button,
    borderRadius: radius.button,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  flat: { boxShadow: [] },
  label: { flexShrink: 1, textAlign: "center" },
  dimmed: { opacity: 0.85 },
  unavailable: { opacity: 0.45 },
});
