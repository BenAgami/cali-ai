import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import type { HeightUnit, Sex } from "@repo/common";

import {
  placeRuler,
  type Size,
} from "@src/components/aboutYou/figurePlacement";
import HeightRuler from "@src/components/body/HeightRuler";
import { useTheme } from "@src/context/ThemeContext";

/** After the figure has started to turn. */
const APPEAR_DELAY_MS = 520;
const APPEAR_MS = 380;
const LINE_HEIGHT = 16;

type HeightStageProps = {
  sex: Sex;
  stage: Size;
  value: number;
  unit: HeightUnit;
  onChange: (heightCm: number) => void;
};

/** The ruler, with a line to the top of the figure's head. */
const HeightStage: React.FC<HeightStageProps> = ({
  sex,
  stage,
  value,
  unit,
  onChange,
}) => {
  const { tokens } = useTheme();
  const { top, height, crownY, lineStartX } = placeRuler(sex, stage);
  // One line over the ruler too, so there is no seam.
  const lineWidth = stage.width - lineStartX + LINE_HEIGHT / 2;
  const line = `M${LINE_HEIGHT / 2} ${LINE_HEIGHT / 2}H${lineWidth}`;

  return (
    <Animated.View
      style={StyleSheet.absoluteFill}
      entering={FadeIn.delay(APPEAR_DELAY_MS).duration(APPEAR_MS)}
      pointerEvents="box-none"
    >
      <View style={[styles.ruler, { top }]}>
        <HeightRuler
          value={value}
          unit={unit}
          onChange={onChange}
          height={height}
          pointerY={crownY - top}
          isPointerHidden
        />
      </View>
      <View
        style={[
          styles.line,
          {
            top: crownY - LINE_HEIGHT / 2,
            left: lineStartX - LINE_HEIGHT / 2,
          },
        ]}
        pointerEvents="none"
      >
        <Svg width={lineWidth} height={LINE_HEIGHT}>
          <Path d={line} stroke={tokens.pointerOutline} strokeWidth={6} />
          <Path d={line} stroke={tokens.accent} strokeWidth={3} />
          <Circle
            cx={LINE_HEIGHT / 2}
            cy={LINE_HEIGHT / 2}
            r={5.5}
            fill={tokens.accent}
            stroke={tokens.onAccent}
            strokeWidth={2}
          />
        </Svg>
      </View>
    </Animated.View>
  );
};

export default HeightStage;

const styles = StyleSheet.create({
  ruler: { position: "absolute", right: 0 },
  line: { position: "absolute" },
});
