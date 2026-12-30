import React from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import WelcomeVideo from "@src/components/auth/WelcomeVideo";
import { useTheme } from "@src/context/ThemeContext";
import { AUTH_MEDIA, type PullUpPhase } from "@src/media/authMedia";

/** How far the picture reaches below the top of the title. */
const OVERLAP = 42;
const FADE_HEIGHT = 52;
/** On short phones, the picture moves up so the athlete stays in view. */
const MAX_SHIFT = 60;

type WelcomeHeroProps = {
  /** The space above the title. */
  availableHeight: number;
  isStill: boolean;
  onPhaseChange: (phase: PullUpPhase | null) => void;
  /** Also called if the poster fails to load. */
  onPosterReady: () => void;
};

const WelcomeHero: React.FC<WelcomeHeroProps> = ({
  availableHeight,
  isStill,
  onPhaseChange,
  onPosterReady,
}) => {
  const { currentTheme, tokens } = useTheme();
  const { width } = useWindowDimensions();

  const picture = isStill
    ? AUTH_MEDIA.pictures.welcomeStill
    : AUTH_MEDIA.pictures.welcomePoster;
  const pictureHeight = width / picture.aspectRatio;
  const height = Math.min(pictureHeight, availableHeight + OVERLAP);
  const shift = Math.min(MAX_SHIFT, (pictureHeight - height) / 2);

  return (
    <View
      style={[styles.container, { height }]}
      pointerEvents="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel="An athlete seen from behind doing a pull-up, with the joints tracked"
    >
      <View style={{ width, height: pictureHeight, marginTop: -shift }}>
        <Image
          source={picture.sources[currentTheme]}
          fadeDuration={0}
          style={styles.poster}
          onLoadEnd={onPosterReady}
        />
        {isStill ? null : (
          <WelcomeVideo
            key={currentTheme}
            theme={currentTheme}
            onPhaseChange={onPhaseChange}
          />
        )}
      </View>
      <LinearGradient
        colors={[tokens.backgroundTransparent, tokens.background]}
        style={[styles.fade, { height: FADE_HEIGHT + shift }]}
      />
    </View>
  );
};

export default WelcomeHero;

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  poster: { width: "100%", height: "100%" },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
