import React from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";

import { useTheme } from "@src/context/ThemeContext";
import { usePicker } from "@src/hooks/usePicker";
import { controlSize, typography } from "@src/theme/tokens";

const ROW = controlSize.wheelRow;
const ROWS_IN_SIGHT = 3;
/** More than can be seen, so a flick doesn't outrun the rendering. */
const ROWS_AROUND = 4;
const MOMENTUM_MS = 320;
const MAX_FONT_SCALE = 1.2;

export const WHEEL_HEIGHT = ROW * ROWS_IN_SIGHT;

type WheelRowProps = {
  mark: number;
  text: string;
  position: SharedValue<number>;
};

const WheelRow: React.FC<WheelRowProps> = ({ mark, text, position }) => {
  const { tokens } = useTheme();
  const style = useAnimatedStyle(() => {
    const offset = mark - position.get();
    const distance = Math.abs(offset);
    return {
      opacity: interpolate(distance, [0, 1, 1.6], [1, 0.5, 0], "clamp"),
      transform: [
        { translateY: offset * ROW },
        { scale: interpolate(distance, [0, 1], [1, 0.76], "clamp") },
      ],
    };
  });

  return (
    <Animated.View style={[styles.row, style]}>
      <Animated.Text
        style={[typography.wheelRow, { color: tokens.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {text}
      </Animated.Text>
    </Animated.View>
  );
};

type WheelProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
};

/** One column of numbers or names. A tap on a row picks it. */
const Wheel: React.FC<WheelProps> = ({
  label,
  value,
  min,
  max,
  onChange,
  format = String,
}) => {
  const { position, nearestMark, gesture, accessibilityProps } = usePicker({
    value,
    min,
    max,
    pixelsPerMark: ROW,
    axis: "y",
    growsToward: "end",
    momentumMs: MOMENTUM_MS,
    tapLength: WHEEL_HEIGHT,
    onChange,
    label,
    valueText: format(value),
  });
  const first = Math.max(min, nearestMark - ROWS_AROUND);
  const last = Math.min(max, nearestMark + ROWS_AROUND);
  const marks = Array.from(
    { length: Math.max(0, last - first + 1) },
    (_, index) => first + index,
  );

  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.wheel} {...accessibilityProps}>
        {marks.map((mark) => (
          <WheelRow
            key={mark}
            mark={mark}
            text={format(mark)}
            position={position}
          />
        ))}
      </View>
    </GestureDetector>
  );
};

export default Wheel;

const styles = StyleSheet.create({
  wheel: { height: WHEEL_HEIGHT, overflow: "hidden" },
  row: {
    position: "absolute",
    top: ROW,
    left: 0,
    right: 0,
    height: ROW,
    alignItems: "center",
    justifyContent: "center",
  },
});
