import React from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import Animated from "react-native-reanimated";

import type { Sex } from "@repo/common";

import { useFigureStage } from "@src/hooks/useFigureStage";
import { useIsReduceMotionOn } from "@src/hooks/useIsReduceMotionOn";
import {
  FIGURE_ASPECT_RATIO,
  FIGURE_MEDIA,
  type FigurePose,
} from "@src/media/figureMedia";

const FADE_MS = 260;
const POSES: readonly FigurePose[] = ["front", "side", "scale"];

type BodyFigureProps = {
  sex: Sex;
  /** Going to the next pose plays a clip. Any other change fades. */
  pose: FigurePose;
  height: number;
  accessibilityLabel: string;
};

/** The 3D man or woman, who turns and steps on a scale between the poses. */
const BodyFigure: React.FC<BodyFigureProps> = ({
  sex,
  pose,
  height,
  accessibilityLabel,
}) => {
  const isReduceMotionOn = useIsReduceMotionOn();
  const { visibleStill, isClipMounted, hasFade, showClip, skipClip } =
    useFigureStage(sex, pose, isReduceMotionOn);
  const { stills, clips } = FIGURE_MEDIA[sex];

  return (
    <View
      style={{ height, aspectRatio: FIGURE_ASPECT_RATIO }}
      pointerEvents="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {POSES.map((name) => (
        // All three stay mounted, so each is decoded before it is needed.
        <Animated.View
          key={name}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: name === visibleStill ? 1 : 0,
              transitionProperty: "opacity",
              transitionDuration: hasFade ? FADE_MS : 0,
            },
          ]}
        >
          <Image source={stills[name]} style={styles.picture} />
        </Animated.View>
      ))}
      {isClipMounted ? (
        <Image
          key={`${sex}-${pose}`}
          source={clips[pose]?.source}
          style={StyleSheet.absoluteFill}
          onDisplay={showClip}
          onError={skipClip}
        />
      ) : null}
    </View>
  );
};

export default BodyFigure;

const styles = StyleSheet.create({
  picture: { flex: 1 },
});
