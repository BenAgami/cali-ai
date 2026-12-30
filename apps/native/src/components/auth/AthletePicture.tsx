import React from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "@src/context/ThemeContext";
import type { AuthPicture } from "@src/media/authMedia";

/** The pictures were drawn for this width. */
const DESIGN_WIDTH = 412;

type AthletePictureProps = {
  picture: AuthPicture;
  /** The part of the picture that shows, from the top of the screen. */
  height: number;
  /** Where the fade to the background starts and ends, from 0 to 1. */
  fade: readonly [number, number];
  /** Without it, screen readers skip the picture. */
  accessibilityLabel?: string;
};

/** Lies behind the top of the screen. */
const AthletePicture: React.FC<AthletePictureProps> = ({
  picture,
  height,
  fade,
  accessibilityLabel,
}) => {
  const { currentTheme, tokens } = useTheme();
  const { width } = useWindowDimensions();
  const pictureWidth = Math.max(DESIGN_WIDTH, width);
  const isDecorative = accessibilityLabel === undefined;

  return (
    <View
      style={[styles.container, { height }]}
      pointerEvents="none"
      accessible={!isDecorative}
      accessibilityRole={isDecorative ? undefined : "image"}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={isDecorative}
      importantForAccessibility={isDecorative ? "no-hide-descendants" : "yes"}
    >
      <Image
        source={picture.sources[currentTheme]}
        fadeDuration={0}
        style={{
          width: pictureWidth,
          height: pictureWidth / picture.aspectRatio,
          marginTop: picture.offsetY,
          marginLeft: (width - pictureWidth) / 2,
        }}
      />
      <LinearGradient
        colors={[tokens.backgroundTransparent, tokens.background]}
        locations={fade}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

export default AthletePicture;

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
});
