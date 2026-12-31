import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { SETTINGS_MEDIA } from "@src/media/settingsMedia";
import type { CameraPosition } from "@src/pose/types";
import { controlSize, radius, spacing, typography } from "@src/theme/tokens";

const MIN_HEIGHT = 268;
const PICTURE_MAX_WIDTH = 400;
/** The top of the picture is empty, so it may lie behind the countdown. */
const PICTURE_OVERLAP = 8;
/** Fixed, so the button doesn't move when "Go" is wider than a number. */
const STATUS_BASIS = 150;
/** The number is large already. */
const NUMBER_MAX_FONT_SCALE = 1.3;

type CountdownPreviewProps = {
  /** The seconds left, or "Go". */
  text: string;
  isPlaying: boolean;
  onStart: () => void;
  onStop: () => void;
  isVoiceOn: boolean;
  camera: CameraPosition;
};

/** Shows what the chosen settings do, on During a workout. */
const CountdownPreview: React.FC<CountdownPreviewProps> = ({
  text,
  isPlaying,
  onStart,
  onStop,
  isVoiceOn,
  camera,
}) => {
  const { tokens } = useTheme();
  const { source, aspectRatio } = SETTINGS_MEDIA.workoutPreviewAthlete;

  return (
    <View style={[styles.card, { backgroundColor: tokens.card }]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { experimental_backgroundImage: tokens.previewGlow },
        ]}
      />
      <View style={styles.header}>
        <View style={styles.status}>
          <Text
            style={[typography.countdown, { color: tokens.text }]}
            maxFontSizeMultiplier={NUMBER_MAX_FONT_SCALE}
            accessibilityLabel={
              isPlaying ? text : `Countdown of ${text} seconds`
            }
            // With the voice on, the screen reader would talk over it.
            accessibilityLiveRegion={
              isPlaying && !isVoiceOn ? "polite" : "none"
            }
          >
            {text}
          </Text>
          <View style={styles.voice}>
            <Ionicons
              name={isVoiceOn ? "volume-high-outline" : "volume-mute-outline"}
              size={18}
              color={tokens.textSecondary}
            />
            <Text
              style={[
                typography.rowDetail,
                styles.voiceText,
                { color: tokens.textSecondary },
              ]}
            >
              {isVoiceOn ? "Read aloud" : "Silent"}
            </Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: tokens.subtleFill },
            pressed && styles.pressed,
          ]}
          onPress={isPlaying ? onStop : onStart}
          accessibilityRole="button"
          accessibilityLabel={
            isPlaying ? "Stop the countdown" : "Try the countdown"
          }
        >
          <Text style={[typography.segment, { color: tokens.text }]}>
            {isPlaying ? "Stop" : "Try it"}
          </Text>
        </Pressable>
      </View>
      <Image
        source={source}
        fadeDuration={0}
        style={[
          styles.picture,
          { aspectRatio },
          camera === "back" && styles.mirrored,
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </View>
  );
};

export default CountdownPreview;

const styles = StyleSheet.create({
  card: {
    minHeight: MIN_HEIGHT,
    marginTop: 10,
    borderRadius: radius.workoutPreview,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.md,
    paddingTop: 14,
    paddingLeft: 20,
    paddingRight: 14,
  },
  status: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: STATUS_BASIS,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  voice: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  voiceText: { flexShrink: 1 },
  button: {
    minHeight: controlSize.touchTarget,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: controlSize.touchTarget / 2,
  },
  picture: {
    width: "100%",
    // Replaces the file's own height, which would win over the aspect ratio.
    height: "auto",
    maxWidth: PICTURE_MAX_WIDTH,
    alignSelf: "center",
    marginTop: -PICTURE_OVERLAP,
  },
  mirrored: { transform: [{ scaleX: -1 }] },
  pressed: { opacity: 0.8 },
});
