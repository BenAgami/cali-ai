import React from "react";
import Animated, {
  type DerivedValue,
  useAnimatedProps,
} from "react-native-reanimated";
import { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import type { MarkPaths } from "@src/components/body/marks";
import { useTheme } from "@src/context/ThemeContext";

const AnimatedPath = Animated.createAnimatedComponent(Path);

type MarkLinesProps = {
  /** Unique on the screen, because on the web ids are shared. */
  id: string;
  paths: DerivedValue<MarkPaths>;
  /** The marks fade out at both ends of this line. */
  fadeTo: { x: number; y: number };
  /** The size of each fade, from 0 to 1. */
  fadeSize: number;
};

/** The marks of a ruler or dial, inside its `Svg`. */
const MarkLines: React.FC<MarkLinesProps> = ({
  id,
  paths,
  fadeTo,
  fadeSize,
}) => {
  const { tokens } = useTheme();
  const minorProps = useAnimatedProps(() => ({ d: paths.get().minor }));
  const majorProps = useAnimatedProps(() => ({ d: paths.get().major }));

  const renderFade = (name: string, color: string) => (
    <LinearGradient
      id={`${id}-${name}`}
      gradientUnits="userSpaceOnUse"
      x1={0}
      y1={0}
      x2={fadeTo.x}
      y2={fadeTo.y}
    >
      <Stop offset={0} stopColor={color} stopOpacity={0} />
      <Stop offset={fadeSize} stopColor={color} />
      <Stop offset={1 - fadeSize} stopColor={color} />
      <Stop offset={1} stopColor={color} stopOpacity={0} />
    </LinearGradient>
  );

  return (
    <>
      <Defs>
        {renderFade("minor", tokens.minorMark)}
        {renderFade("major", tokens.majorMark)}
      </Defs>
      <AnimatedPath
        animatedProps={minorProps}
        stroke={`url(#${id}-minor)`}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <AnimatedPath
        animatedProps={majorProps}
        stroke={`url(#${id}-major)`}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </>
  );
};

export default MarkLines;
