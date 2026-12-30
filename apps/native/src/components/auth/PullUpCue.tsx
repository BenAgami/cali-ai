import React, { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import type { PullUpPhase } from "@src/media/authMedia";
import { typography } from "@src/theme/tokens";

const FADE_MS = 200;

const CUES: Record<PullUpPhase, string> = {
  hang: "Arms straight",
  top: "Chin over the bar",
};

/** Names what the athlete does right. It fades out between the two phases. */
const PullUpCue: React.FC<{ phase: PullUpPhase | null }> = ({ phase }) => {
  const { currentTheme, tokens } = useTheme();
  const opacity = useRef(new Animated.Value(phase ? 1 : 0)).current;
  /** Stays while fading out, when there is no phase anymore. */
  const [shownPhase, setShownPhase] = useState<PullUpPhase>(phase ?? "hang");

  useEffect(() => {
    if (phase) setShownPhase(phase);
    Animated.timing(opacity, {
      toValue: phase ? 1 : 0,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [opacity, phase]);

  const isDark = currentTheme === "dark";

  return (
    <Animated.View
      style={[styles.row, { opacity }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Platform.OS === "ios" ? (
        <Ionicons
          name="checkmark"
          size={18}
          color={isDark ? tokens.accent : tokens.text}
        />
      ) : (
        <View
          style={[
            styles.circle,
            { backgroundColor: isDark ? tokens.accent : tokens.text },
          ]}
        >
          <Ionicons
            name="checkmark"
            size={13}
            color={isDark ? tokens.onAccent : tokens.accent}
          />
        </View>
      )}
      <Text style={[typography.cue, { color: tokens.text }]}>
        {CUES[shownPhase]}
      </Text>
    </Animated.View>
  );
};

export default PullUpCue;

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 7 },
  circle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
});
