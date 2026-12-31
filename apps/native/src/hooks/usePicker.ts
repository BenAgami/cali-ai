import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AccessibilityActionEvent, ViewProps } from "react-native";
import { Gesture, type PanGesture } from "react-native-gesture-handler";
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { getPickerGlide } from "@repo/common";

/** How the picker follows a value that was typed or set with - and +. */
const FOLLOW_MS = 160;
/** A finger that moves less is tapping. */
const TAP_SLOP = 4;
/** A finger that moves this far up or down on the dial scrolls the page. */
const SCROLL_SLOP = 10;
const GLIDE_EASING = Easing.out(Easing.poly(4));

type PickerOptions = {
  /** In marks, and fractions of them. */
  value: number;
  min: number;
  max: number;
  pixelsPerMark: number;
  axis: "x" | "y";
  /** Which way the marks grow along the axis. The content follows the finger. */
  growsToward: "start" | "end";
  /** How long the speed at release carries the picker on. */
  momentumMs: number;
  /** The length along the axis, for pickers where a tap picks a mark. */
  tapLength?: number;
  /** Only called when the user picks. The last call is the final mark. */
  onChange: (mark: number) => void;
  label: string;
  /** The value and unit, as a screen reader says it. */
  valueText: string;
};

type Picker = {
  position: SharedValue<number>;
  /** Follows `position`, to render only the numbers near it. */
  nearestMark: number;
  gesture: PanGesture;
  accessibilityProps: ViewProps;
};

/** Drag, flick and snap, shared by the wheels, the ruler and the dial. */
export const usePicker = ({
  value,
  min,
  max,
  pixelsPerMark,
  axis,
  growsToward,
  momentumMs,
  tapLength,
  onChange,
  label,
  valueText,
}: PickerOptions): Picker => {
  const position = useSharedValue(value);
  const isPicking = useSharedValue(false);
  const [isMoving, setIsMoving] = useState(false);
  const [nearestMark, setNearestMark] = useState(Math.round(value));
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // While the user picks, the value follows the picker and not the reverse.
  useEffect(() => {
    if (isMoving) return;
    position.set(withTiming(value, { duration: FOLLOW_MS }));
  }, [value, isMoving, position]);

  const reportMark = useCallback((mark: number, isPicked: boolean) => {
    setNearestMark(mark);
    if (isPicked) onChangeRef.current(mark);
  }, []);

  useAnimatedReaction(
    () => Math.round(position.get()),
    (mark, previous) => {
      if (mark === previous) return;
      scheduleOnRN(reportMark, mark, isPicking.get());
    },
    [reportMark],
  );

  const finish = useCallback((mark: number) => {
    onChangeRef.current(mark);
    setIsMoving(false);
  }, []);

  // Runs on the UI thread, so it can't start after a newer touch.
  const glide = useCallback(
    (from: number, velocity: number) => {
      "worklet";
      const { mark, durationMs } = getPickerGlide({
        position: from,
        velocity,
        momentumMs,
        pixelsPerMark,
        min,
        max,
      });
      position.set(
        withTiming(
          mark,
          { duration: durationMs, easing: GLIDE_EASING },
          (isFinished) => {
            // A new touch stops the glide, and then ends it itself.
            if (!isFinished) return;
            isPicking.set(false);
            scheduleOnRN(finish, mark);
          },
        ),
      );
    },
    [finish, isPicking, max, min, momentumMs, pixelsPerMark, position],
  );

  const dragStart = useSharedValue(0);
  const wasGliding = useSharedValue(false);
  const hasDragged = useSharedValue(false);
  const gesture = useMemo(() => {
    const isHorizontal = axis === "x";
    const marksPerPixel = (growsToward === "end" ? -1 : 1) / pixelsPerMark;

    // Both report a touch at once, but only a sideways drag moves the dial.
    const pan = isHorizontal
      ? Gesture.Pan()
          .activeOffsetX([-TAP_SLOP, TAP_SLOP])
          .failOffsetY([-SCROLL_SLOP, SCROLL_SLOP])
      : Gesture.Pan().minDistance(0);
    // The dial's gesture has already waited for the finger to move this far.
    const slop = isHorizontal ? 0 : TAP_SLOP;

    return (
      pan
        // A drag starts only once the finger moves. Touching stops a glide.
        .onBegin(() => {
          cancelAnimation(position);
          dragStart.set(position.get());
          wasGliding.set(isPicking.get());
          hasDragged.set(false);
          isPicking.set(true);
          scheduleOnRN(setIsMoving, true);
        })
        .onUpdate((event) => {
          const moved = isHorizontal ? event.translationX : event.translationY;
          if (!hasDragged.get() && Math.abs(moved) < slop) return;
          hasDragged.set(true);
          const next = dragStart.get() + moved * marksPerPixel;
          position.set(Math.min(max, Math.max(min, next)));
        })
        // Also called for a tap, which never becomes a drag.
        .onFinalize((event) => {
          const isTap = !hasDragged.get();
          if (isTap && !wasGliding.get()) {
            if (tapLength === undefined) {
              // Only touching a ruler must not round the value under it.
              isPicking.set(false);
              scheduleOnRN(setIsMoving, false);
              return;
            }
            const tapped = (isHorizontal ? event.x : event.y) - tapLength / 2;
            const marks = Math.round(tapped * -marksPerPixel);
            glide(dragStart.get() + marks, 0);
            return;
          }
          const speed = isHorizontal ? event.velocityX : event.velocityY;
          glide(position.get(), isTap ? 0 : (speed * marksPerPixel) / 1000);
        })
    );
  }, [
    axis,
    dragStart,
    glide,
    growsToward,
    hasDragged,
    isPicking,
    max,
    min,
    pixelsPerMark,
    position,
    tapLength,
    wasGliding,
  ]);

  const onAccessibilityAction = ({ nativeEvent }: AccessibilityActionEvent) => {
    const step = nativeEvent.actionName === "increment" ? 1 : -1;
    const next = Math.min(max, Math.max(min, Math.round(value) + step));
    // A value just outside the marks must not move the wrong way.
    if ((next - value) * step > 0) onChange(next);
  };

  return {
    position,
    nearestMark,
    gesture,
    accessibilityProps: {
      accessible: true,
      accessibilityRole: "adjustable",
      accessibilityLabel: label,
      accessibilityValue: { text: valueText },
      accessibilityActions: [{ name: "increment" }, { name: "decrement" }],
      onAccessibilityAction,
    },
  };
};
