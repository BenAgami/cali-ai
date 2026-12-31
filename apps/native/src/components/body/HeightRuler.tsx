import React from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import {
  BODY_SCALES,
  formatBodyValue,
  fromScaleValue,
  type HeightUnit,
  toScaleValue,
} from "@repo/common";

import MarkLines from "@src/components/body/MarkLines";
import { buildRulerMarks, getNumberedMarks } from "@src/components/body/marks";
import { MARK_LAYOUTS, SPOKEN_UNITS } from "@src/constants/bodyPickers";
import { useTheme } from "@src/context/ThemeContext";
import { usePicker } from "@src/hooks/usePicker";
import { typography } from "@src/theme/tokens";

const WIDTH = 112;
const NUMBER_WIDTH = 74;
const NUMBER_HEIGHT = 20;
const FADE_SIZE = 0.16;
const MOMENTUM_MS = 170;
/** A number fades out from here to the pointer, which would cross it. */
const CLEAR_START = 26;
const CLEAR_END = 10;
/** Leaves room for the round end of the line. */
const POINTER_LEFT = 4;

type RulerNumberProps = {
  mark: number;
  text: string;
  position: SharedValue<number>;
  pixelsPerMark: number;
  height: number;
  pointerY: number;
};

const RulerNumber: React.FC<RulerNumberProps> = ({
  mark,
  text,
  position,
  pixelsPerMark,
  height,
  pointerY,
}) => {
  const { tokens } = useTheme();
  const style = useAnimatedStyle(() => {
    const offset = (mark - position.get()) * pixelsPerMark;
    const y = pointerY - offset;
    const fromEnd = Math.min(y, height - y) / (height * FADE_SIZE);
    const fromPointer =
      (Math.abs(offset) - CLEAR_END) / (CLEAR_START - CLEAR_END);
    return {
      opacity: Math.min(1, Math.max(0, Math.min(fromEnd, fromPointer))),
      transform: [{ translateY: y - NUMBER_HEIGHT / 2 }],
    };
  });

  return (
    <Animated.Text
      style={[
        typography.cue,
        styles.number,
        { color: tokens.textSecondary },
        style,
      ]}
      allowFontScaling={false}
    >
      {text}
    </Animated.Text>
  );
};

type HeightRulerProps = {
  /** In centimeters. */
  value: number;
  unit: HeightUnit;
  onChange: (heightCm: number) => void;
  height: number;
  /** Where the height is read, from the top. In the middle by default. */
  pointerY?: number;
  /** For a screen that draws its own line across the ruler. */
  isPointerHidden?: boolean;
};

const Ruler: React.FC<HeightRulerProps> = ({
  value,
  unit,
  onChange,
  height,
  pointerY = height / 2,
  isPointerHidden = false,
}) => {
  const { tokens } = useTheme();
  const { min, max } = BODY_SCALES[unit];
  const layout = MARK_LAYOUTS[unit];
  const { pixelsPerMark } = layout;
  const { position, nearestMark, gesture, accessibilityProps } = usePicker({
    value: toScaleValue(value, unit),
    min,
    max,
    pixelsPerMark,
    axis: "y",
    growsToward: "start",
    momentumMs: MOMENTUM_MS,
    onChange: (mark) => onChange(fromScaleValue(mark, unit)),
    label: "Height",
    valueText: `${formatBodyValue(value, unit)} ${SPOKEN_UNITS[unit]}`,
  });
  const paths = useDerivedValue(() =>
    buildRulerMarks(
      { position: position.get(), min, max, ...layout },
      { width: WIDTH, height, pointerY },
    ),
  );
  const numberedMarks = getNumberedMarks(nearestMark, height / pixelsPerMark, {
    min,
    max,
    ...layout,
  });
  const pointer = `M${POINTER_LEFT} ${pointerY}H${WIDTH}`;

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.ruler, { height }]} {...accessibilityProps}>
        <Svg width={WIDTH} height={height}>
          <MarkLines
            id="ruler"
            paths={paths}
            fadeTo={{ x: 0, y: height }}
            fadeSize={FADE_SIZE}
          />
          {isPointerHidden ? null : (
            <>
              <Path
                d={pointer}
                stroke={tokens.pointerOutline}
                strokeWidth={6}
                strokeLinecap="round"
              />
              <Path
                d={pointer}
                stroke={tokens.accent}
                strokeWidth={3}
                strokeLinecap="round"
              />
            </>
          )}
        </Svg>
        {numberedMarks.map((mark) => (
          <RulerNumber
            key={mark}
            mark={mark}
            text={formatBodyValue(fromScaleValue(mark, unit), unit).replace(
              "′0″",
              "′",
            )}
            position={position}
            pixelsPerMark={pixelsPerMark}
            height={height}
            pointerY={pointerY}
          />
        ))}
      </View>
    </GestureDetector>
  );
};

/** Starts over in the other unit, instead of rolling from 178 to 70. */
const HeightRuler: React.FC<HeightRulerProps> = (props) => (
  <Ruler key={props.unit} {...props} />
);

export default HeightRuler;

const styles = StyleSheet.create({
  ruler: { width: WIDTH, overflow: "hidden" },
  number: {
    position: "absolute",
    top: 0,
    left: 0,
    width: NUMBER_WIDTH,
    height: NUMBER_HEIGHT,
    textAlign: "right",
  },
});
