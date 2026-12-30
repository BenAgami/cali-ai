import React from "react";
import { Animated, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "@src/context/ThemeContext";
import { spacing } from "@src/theme/tokens";

/** Fully visible after scrolling this far. */
const FADE_DISTANCE = 24;

type TopBarFadeProps = {
  scrollY: Animated.Value;
  /** Above the soft edge. */
  height: number;
};

/** Keeps scrolled text away from the clock and the back button. */
const TopBarFade: React.FC<TopBarFadeProps> = ({ scrollY, height }) => {
  const { tokens } = useTheme();

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: scrollY.interpolate({
            inputRange: [0, FADE_DISTANCE],
            outputRange: [0, 1],
            extrapolate: "clamp",
          }),
        },
      ]}
      pointerEvents="none"
    >
      <View style={{ height, backgroundColor: tokens.background }} />
      <LinearGradient
        colors={[tokens.background, tokens.backgroundTransparent]}
        style={styles.edge}
      />
    </Animated.View>
  );
};

export default TopBarFade;

const styles = StyleSheet.create({
  container: { position: "absolute", top: 0, left: 0, right: 0 },
  edge: { height: spacing.md },
});
