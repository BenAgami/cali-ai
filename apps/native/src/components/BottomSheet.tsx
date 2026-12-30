import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { useTheme } from "@src/context/ThemeContext";
import { useIsReduceMotionOn } from "@src/hooks/useIsReduceMotionOn";
import { radius, spacing, typography } from "@src/theme/tokens";

const OPEN_MS = 420;
const CLOSE_MS = 240;
const OPEN_EASING = Easing.bezier(0.2, 0.85, 0.2, 1);
const PADDING_BOTTOM = 32;

type BottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** While a request runs, neither Android back nor a tap outside closes it. */
  isCloseDisabled?: boolean;
  title: string;
  description?: string;
  children: React.ReactNode;
};

/** A `Modal`, so screen readers and Android back stay inside it. */
const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  isCloseDisabled = false,
  title,
  description,
  children,
}) => {
  const { tokens } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isStill = useIsReduceMotionOn();
  const titleRef = useRef<Text>(null);
  /** Stays true until the sheet has moved out. */
  const [isVisible, setIsVisible] = useState(isOpen);
  const progress = useSharedValue(0);

  if (isOpen && !isVisible) setIsVisible(true);

  useEffect(() => {
    progress.set(
      withTiming(
        isOpen ? 1 : 0,
        {
          duration: isStill ? 0 : isOpen ? OPEN_MS : CLOSE_MS,
          easing: isOpen ? OPEN_EASING : Easing.in(Easing.quad),
          // `isStill` also follows a change while the app is open.
          reduceMotion: ReduceMotion.Never,
        },
        (isFinished) => {
          if (isFinished && !isOpen) scheduleOnRN(setIsVisible, false);
        },
      ),
    );
  }, [isOpen, isStill, progress]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(1 - progress.get()) * 100}%` }],
  }));

  const close = () => {
    if (!isCloseDisabled) onClose();
  };

  const focusTitle = () => {
    if (!titleRef.current) return;
    AccessibilityInfo.sendAccessibilityEvent(titleRef.current, "focus");
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
      onShow={focusTitle}
    >
      <View
        style={styles.container}
        accessibilityViewIsModal
        onAccessibilityEscape={close}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tokens.scrim },
            scrimStyle,
          ]}
        >
          <Pressable
            style={styles.fill}
            onPress={close}
            disabled={isCloseDisabled}
            accessibilityRole="button"
            accessibilityLabel="Close"
            accessibilityState={{ disabled: isCloseDisabled }}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: height - insets.top - spacing.screen,
              backgroundColor: tokens.card,
              boxShadow: tokens.sheetShadow,
            },
            sheetStyle,
          ]}
        >
          <ScrollView
            contentContainerStyle={[
              styles.content,
              {
                paddingBottom: Math.max(
                  PADDING_BOTTOM,
                  insets.bottom + spacing.xl,
                ),
              },
            ]}
            bounces={false}
          >
            <Text
              ref={titleRef}
              style={[
                typography.sheetTitle,
                styles.title,
                { color: tokens.text },
              ]}
              accessibilityRole="header"
            >
              {title}
            </Text>
            {description ? (
              <Text
                style={[
                  typography.sheetBody,
                  styles.description,
                  { color: tokens.textSecondary },
                ]}
              >
                {description}
              </Text>
            ) : null}
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default BottomSheet;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  container: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  content: { paddingTop: 28, paddingHorizontal: spacing.screen },
  /** The padding is where Android draws a "g" when system text is largest. */
  title: { paddingBottom: 6, marginBottom: -6 },
  description: { marginTop: spacing.xs },
});
