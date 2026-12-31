import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated from "react-native-reanimated";

import { useTheme } from "@src/context/ThemeContext";
import { useIsReduceMotionOn } from "@src/hooks/useIsReduceMotionOn";
import { spacing, typography } from "@src/theme/tokens";

export const TOP_BAR_HEIGHT = 48;
const BAR_WIDTH = 34;
const FILL_MS = 500;
const MAX_FONT_SCALE = 1.4;

type StepTopBarProps = {
  stepNumber: number;
  stepCount: number;
  /** Left out where there is nothing to go back to. */
  onBack?: () => void;
  /** Left out on a step that needs an answer. */
  onSkip?: () => void;
  isDisabled: boolean;
};

const StepTopBar: React.FC<StepTopBarProps> = ({
  stepNumber,
  stepCount,
  onBack,
  onSkip,
  isDisabled,
}) => {
  const { tokens } = useTheme();
  const isReduceMotionOn = useIsReduceMotionOn();

  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            onPress={onBack}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityLabel="Back"
            accessibilityState={{ disabled: isDisabled }}
          >
            <Ionicons
              name={Platform.OS === "ios" ? "chevron-back" : "arrow-back"}
              size={24}
              color={tokens.text}
            />
          </Pressable>
        ) : null}
      </View>
      <View
        style={styles.progress}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Step ${stepNumber} of ${stepCount}`}
      >
        {Array.from({ length: stepCount }, (_, index) => (
          <View
            key={index}
            style={[styles.step, { backgroundColor: tokens.progressTrack }]}
          >
            <Animated.View
              style={[
                styles.fill,
                {
                  backgroundColor: tokens.accent,
                  transform: [
                    { translateX: index < stepNumber ? 0 : -BAR_WIDTH },
                  ],
                  transitionProperty: "transform",
                  transitionDuration: isReduceMotionOn ? 0 : FILL_MS,
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={[styles.side, styles.end]}>
        {onSkip ? (
          <Pressable
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
            onPress={onSkip}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled }}
          >
            <Text
              style={[
                typography.buttonSecondary,
                { color: tokens.textSecondary },
              ]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              Skip
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

export default StepTopBar;

const styles = StyleSheet.create({
  bar: {
    height: TOP_BAR_HEIGHT,
    paddingLeft: spacing.md,
    paddingRight: spacing.screen,
    flexDirection: "row",
    alignItems: "center",
  },
  side: { flex: 1 },
  end: { alignItems: "flex-end" },
  back: {
    width: TOP_BAR_HEIGHT,
    height: TOP_BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  skip: {
    minWidth: TOP_BAR_HEIGHT,
    height: TOP_BAR_HEIGHT,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
  progress: { flexDirection: "row", gap: spacing.xs },
  step: { width: BAR_WIDTH, height: 5, borderRadius: 3, overflow: "hidden" },
  fill: { flex: 1, borderRadius: 3 },
});
