import React, { useRef } from "react";
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import InlineMessage from "@src/components/form/InlineMessage";
import { useTheme } from "@src/context/ThemeContext";
import { useIsKeyboardVisible } from "@src/hooks/useIsKeyboardVisible";
import {
  type FieldWithHelp,
  useRevealFocusedField,
} from "@src/hooks/useRevealFocusedField";
import type { AuthPicture } from "@src/media/authMedia";
import { controlSize, radius, spacing, typography } from "@src/theme/tokens";
import type { FormMessage } from "@src/types/form";

/** The pictures were drawn for this width. */
const DESIGN_WIDTH = 412;
/** The height of the phone that `contentTop` was drawn for. */
const DESIGN_HEIGHT = Platform.OS === "ios" ? 852 : 892;

/** How far the picture reaches below the top of the title. */
const PICTURE_OVERLAP = 12;

/** The top bar is fully visible after scrolling this far. */
const TOP_BAR_FADE_DISTANCE = 24;

/** How far the title moves up to make room for messages. */
const MESSAGE_LIFT = 34;
const FIELD_ERROR_LIFT = 22;
const MAX_FIELD_ERRORS_LIFT = 48;

type AuthScreenLayoutProps = {
  picture: AuthPicture;
  title: string;
  subtitle?: React.ReactNode;
  /** Where the title starts on the design. Shorter phones get less. */
  contentTop: number;
  onBack?: () => void;
  isBackDisabled?: boolean;
  /** About the whole form. It is shown below the title. */
  message?: FormMessage | null;
  fieldErrorCount?: number;
  /** Its help stays visible above the keyboard when there is room. */
  fieldWithHelp?: FieldWithHelp;
  children: React.ReactNode;
  /** The main button. It stays above the keyboard, however small the phone. */
  action?: React.ReactNode;
  /** Other ways to continue. Hidden while the keyboard is open. */
  alternatives?: React.ReactNode;
  /** At the bottom when there is room. Hidden while the keyboard is open. */
  footer?: React.ReactNode;
};

/** The athlete fades into the background, with the form below. */
const AuthScreenLayout: React.FC<AuthScreenLayoutProps> = ({
  picture,
  title,
  subtitle,
  contentTop,
  onBack,
  isBackDisabled = false,
  message,
  fieldErrorCount = 0,
  fieldWithHelp,
  children,
  action,
  alternatives,
  footer,
}) => {
  const { currentTheme, tokens } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isKeyboardVisible = useIsKeyboardVisible();
  const scrollY = useRef(new Animated.Value(0)).current;
  const backTop = insets.top + spacing.sm;
  /** Leaves room for the back button only, so the form fits above the keyboard. */
  const topWithKeyboard = backTop + controlSize.touchTarget + spacing.md;
  const { scrollRef, trackOffset, reveal } = useRevealFocusedField({
    coveredTop: topWithKeyboard,
    fieldWithHelp,
  });
  const lift =
    (message ? MESSAGE_LIFT : 0) +
    Math.min(MAX_FIELD_ERRORS_LIFT, FIELD_ERROR_LIFT * fieldErrorCount);
  const top = isKeyboardVisible
    ? topWithKeyboard
    : (contentTop - lift) * Math.min(1, height / DESIGN_HEIGHT);
  const pictureWidth = Math.max(DESIGN_WIDTH, width);

  return (
    <View style={[styles.fill, { backgroundColor: tokens.background }]}>
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.fill}
      >
        <Animated.ScrollView
          ref={scrollRef}
          onLayout={reveal}
          style={isKeyboardVisible && styles.scrollAboveAction}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: top,
              paddingBottom: isKeyboardVisible ? 0 : insets.bottom + spacing.sm,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true, listener: trackOffset },
          )}
        >
          <View
            style={[styles.picture, { height: top + PICTURE_OVERLAP }]}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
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
              locations={[0.52, 0.98]}
              style={StyleSheet.absoluteFill}
            />
          </View>

          <Text
            style={[typography.title, { color: tokens.text }]}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[
                typography.body,
                styles.subtitle,
                { color: tokens.textSecondary },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
          {message ? (
            <View style={styles.message}>
              <InlineMessage message={message.text} tone={message.tone} />
            </View>
          ) : null}
          <View style={styles.form} onFocus={reveal}>
            {children}
          </View>
          {isKeyboardVisible ? null : (
            <>
              {action}
              {alternatives ? (
                <View style={styles.alternatives}>{alternatives}</View>
              ) : null}
              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </>
          )}
        </Animated.ScrollView>
        {isKeyboardVisible && action ? (
          <View style={styles.actionAboveKeyboard}>{action}</View>
        ) : null}
      </KeyboardAvoidingView>

      {/* Keeps scrolled text away from the clock and the back button. */}
      <Animated.View
        style={[
          styles.topBar,
          {
            opacity: scrollY.interpolate({
              inputRange: [0, TOP_BAR_FADE_DISTANCE],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
          },
        ]}
        pointerEvents="none"
      >
        <View
          style={{
            height: backTop + controlSize.touchTarget,
            backgroundColor: tokens.background,
          }}
        />
        <LinearGradient
          colors={[tokens.background, tokens.backgroundTransparent]}
          style={styles.topBarEdge}
        />
      </Animated.View>

      {onBack ? (
        <Pressable
          style={[
            styles.back,
            {
              top: backTop,
              backgroundColor: tokens.backButton,
              boxShadow: tokens.backButtonShadow,
            },
          ]}
          onPress={onBack}
          disabled={isBackDisabled}
          accessibilityState={{ disabled: isBackDisabled }}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color={tokens.text} />
        </Pressable>
      ) : null}
    </View>
  );
};

export default AuthScreenLayout;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /** Only as tall as the form, so the main button comes right after it. */
  scrollAboveAction: { flexGrow: 0, flexShrink: 1 },
  actionAboveKeyboard: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.md,
  },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  picture: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  topBar: { position: "absolute", top: 0, left: 0, right: 0 },
  topBarEdge: { height: spacing.md },
  subtitle: { marginTop: spacing.sm },
  message: { marginTop: spacing.lg },
  form: { marginTop: spacing.xl },
  alternatives: { marginTop: spacing.md },
  footer: { marginTop: "auto", paddingTop: spacing.xl },
  back: {
    position: "absolute",
    left: 20,
    width: controlSize.touchTarget,
    height: controlSize.touchTarget,
    borderRadius: radius.backButton,
    alignItems: "center",
    justifyContent: "center",
  },
});
