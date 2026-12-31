import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cubicBezier } from "react-native-reanimated";

import type { AboutYouStep, Sex } from "@repo/common";

import {
  FIGURE_HEIGHT,
  FIGURE_POSES,
  FIGURE_WIDTH,
  placeFigure,
  type Size,
} from "@src/components/aboutYou/figurePlacement";
import BodyFigure from "@src/components/body/BodyFigure";
import { useTheme } from "@src/context/ThemeContext";
import { useIsReduceMotionOn } from "@src/hooks/useIsReduceMotionOn";
import type { FigurePose } from "@src/media/figureMedia";

const MOVE_MS = 1200;
const FADE_MS = 260;
const MOVE_EASING = cubicBezier(0.5, 0, 0.2, 1);
const FADED_OPACITY = 0.5;
const GLOW_WIDTH = 340;
const GLOW_HEIGHT = 74;
const GROUND = 0.953;

const POSE_LABELS: Record<FigurePose, string> = {
  front: "standing relaxed, facing you",
  side: "standing tall, side-on to a ruler",
  scale: "standing on a scale, looking down",
};

type StageFigureProps = {
  /** The person this figure shows. */
  sex: Sex;
  chosenSex: Sex | null;
  step: AboutYouStep;
  stage: Size;
};

/** Stands in its card first. The chosen one then moves through the steps. */
const StageFigure: React.FC<StageFigureProps> = ({
  sex,
  chosenSex,
  step,
  stage,
}) => {
  const { tokens } = useTheme();
  const isReduceMotionOn = useIsReduceMotionOn();
  const isAsking = step === "SEX";
  // After Skip, the man is shown.
  const isShown = isAsking || sex === (chosenSex ?? "MALE");
  const isFaded = isAsking && chosenSex !== null && chosenSex !== sex;
  // A figure that isn't shown waits in its card, so it never plays a clip.
  const { x, y, scale } = placeFigure(isShown ? step : "SEX", sex, stage);
  const pose = isShown ? FIGURE_POSES[step] : "front";
  const name =
    chosenSex === null
      ? "Athlete"
      : sex === "MALE"
        ? "Male athlete"
        : "Female athlete";
  const isHiddenFromReaders = isAsking || !isShown;

  return (
    <Animated.View
      style={[
        styles.figure,
        {
          opacity: isShown ? (isFaded ? FADED_OPACITY : 1) : 0,
          transform: [{ translateX: x }, { translateY: y }, { scale }],
          transitionProperty: ["opacity", "transform"],
          transitionDuration: isReduceMotionOn ? 0 : [FADE_MS, MOVE_MS],
          transitionTimingFunction: MOVE_EASING,
        },
      ]}
      pointerEvents="none"
      accessibilityElementsHidden={isHiddenFromReaders}
      importantForAccessibility={
        isHiddenFromReaders ? "no-hide-descendants" : "auto"
      }
    >
      {isAsking ? null : (
        <View
          style={[
            styles.glow,
            { experimental_backgroundImage: tokens.floorGlow },
          ]}
        />
      )}
      <BodyFigure
        sex={sex}
        pose={pose}
        height={FIGURE_HEIGHT}
        accessibilityLabel={`${name} ${POSE_LABELS[pose]}`}
      />
    </Animated.View>
  );
};

export default StageFigure;

const styles = StyleSheet.create({
  figure: {
    position: "absolute",
    top: 0,
    left: 0,
    width: FIGURE_WIDTH,
    height: FIGURE_HEIGHT,
  },
  glow: {
    position: "absolute",
    left: (FIGURE_WIDTH - GLOW_WIDTH) / 2,
    top: FIGURE_HEIGHT * GROUND - GLOW_HEIGHT / 2,
    width: GLOW_WIDTH,
    height: GLOW_HEIGHT,
  },
});
