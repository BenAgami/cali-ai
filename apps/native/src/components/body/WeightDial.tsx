import React, { useState } from "react";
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
  toScaleValue,
  type WeightUnit,
} from "@repo/common";

import MarkLines from "@src/components/body/MarkLines";
import { buildDialMarks, getNumberedMarks } from "@src/components/body/marks";
import { MARK_LAYOUTS, SPOKEN_UNITS } from "@src/constants/bodyPickers";
import { useTheme } from "@src/context/ThemeContext";
import { usePicker } from "@src/hooks/usePicker";
import { typography } from "@src/theme/tokens";

export const DIAL_HEIGHT = 84;
const TOP = 6;
const CIRCLE_RADIUS = 430;
const NUMBER_RADIUS = CIRCLE_RADIUS - 42;
const NUMBER_WIDTH = 48;
const NUMBER_HEIGHT = 20;
const FADE_SIZE = 0.2;
const MOMENTUM_MS = 170;
/** A number fades out from here to the pointer, which would cross it. */
const CLEAR_START = 26;
const CLEAR_END = 10;
const POINTER_LENGTH = 36;

type DialNumberProps = {
  mark: number;
  text: string;
  position: SharedValue<number>;
  pixelsPerMark: number;
  width: number;
};

const DialNumber: React.FC<DialNumberProps> = ({
  mark,
  text,
  position,
  pixelsPerMark,
  width,
}) => {
  const { tokens } = useTheme();
  const style = useAnimatedStyle(() => {
    const offset = (mark - position.get()) * pixelsPerMark;
    const angle = offset / CIRCLE_RADIUS;
    const x = width / 2 + NUMBER_RADIUS * Math.sin(angle);
    const y = TOP + CIRCLE_RADIUS - NUMBER_RADIUS * Math.cos(angle);
    const fromEnd = Math.min(x, width - x) / (width * FADE_SIZE);
    const fromPointer =
      (Math.abs(offset) - CLEAR_END) / (CLEAR_START - CLEAR_END);
    return {
      opacity: Math.min(1, Math.max(0, Math.min(fromEnd, fromPointer))),
      transform: [
        { translateX: x - NUMBER_WIDTH / 2 },
        { translateY: y - NUMBER_HEIGHT / 2 },
        { rotate: `${angle}rad` },
      ],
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

type WeightDialProps = {
  /** In kilograms. */
  value: number;
  unit: WeightUnit;
  onChange: (weightKg: number) => void;
};

const Dial: React.FC<WeightDialProps> = ({ value, unit, onChange }) => {
  const { tokens } = useTheme();
  const [width, setWidth] = useState(0);
  const { min, max, step } = BODY_SCALES[unit];
  const marks = { min: min / step, max: max / step };
  const layout = MARK_LAYOUTS[unit];
  const { pixelsPerMark } = layout;
  const { position, nearestMark, gesture, accessibilityProps } = usePicker({
    value: toScaleValue(value, unit) / step,
    ...marks,
    pixelsPerMark,
    axis: "x",
    growsToward: "end",
    momentumMs: MOMENTUM_MS,
    onChange: (mark) => onChange(fromScaleValue(mark * step, unit)),
    label: "Weight",
    valueText: `${formatBodyValue(value, unit)} ${SPOKEN_UNITS[unit]}`,
  });
  const paths = useDerivedValue(() =>
    buildDialMarks(
      { position: position.get(), ...marks, ...layout },
      { width, top: TOP, circleRadius: CIRCLE_RADIUS },
    ),
  );
  const numberedMarks = getNumberedMarks(
    nearestMark,
    width / 2 / pixelsPerMark,
    { ...marks, ...layout },
  );
  const pointer = `M${width / 2} ${TOP}v${POINTER_LENGTH}`;

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={styles.dial}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        {...accessibilityProps}
      >
        <Svg width={width} height={DIAL_HEIGHT}>
          <MarkLines
            id="dial"
            paths={paths}
            fadeTo={{ x: width, y: 0 }}
            fadeSize={FADE_SIZE}
          />
          <Path
            d={pointer}
            stroke={tokens.pointerOutline}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <Path
            d={pointer}
            stroke={tokens.accent}
            strokeWidth={4}
            strokeLinecap="round"
          />
        </Svg>
        {numberedMarks.map((mark) => (
          <DialNumber
            key={mark}
            mark={mark}
            text={String(mark * step)}
            position={position}
            pixelsPerMark={pixelsPerMark}
            width={width}
          />
        ))}
      </View>
    </GestureDetector>
  );
};

/** Starts over in the other unit, instead of rolling from 72 to 159. */
const WeightDial: React.FC<WeightDialProps> = (props) => (
  <Dial key={props.unit} {...props} />
);

export default WeightDial;

const styles = StyleSheet.create({
  dial: { height: DIAL_HEIGHT, overflow: "hidden" },
  number: {
    position: "absolute",
    top: 0,
    left: 0,
    width: NUMBER_WIDTH,
    height: NUMBER_HEIGHT,
    textAlign: "center",
  },
});
