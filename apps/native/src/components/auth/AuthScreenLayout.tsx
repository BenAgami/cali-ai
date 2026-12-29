import React from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@src/context/ThemeContext";
import { useIsKeyboardVisible } from "@src/hooks/useIsKeyboardVisible";
import type { AuthPicture } from "@src/media/authMedia";
import { controlSize, radius, spacing, typography } from "@src/theme/tokens";

/** The phone the design was drawn for. */
const DESIGN_WIDTH = 412;
const DESIGN_HEIGHT = 892;

/** How far the picture reaches below the top of the title. */
const PICTURE_OVERLAP = 12;

type AuthScreenLayoutProps = {
  picture: AuthPicture;
  title: string;
  subtitle?: React.ReactNode;
  /** Where the title starts on the design. Shorter phones get less. */
  contentTop: number;
  onBack?: () => void;
  children: React.ReactNode;
  /** Sits at the bottom of the screen when there is room. */
  footer?: React.ReactNode;
};

/** The athlete fades into the background, with the form below. */
const AuthScreenLayout: React.FC<AuthScreenLayoutProps> = ({
  picture,
  title,
  subtitle,
  contentTop,
  onBack,
  children,
  footer,
}) => {
  const { currentTheme, tokens } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isKeyboardVisible = useIsKeyboardVisible();

  const backTop = insets.top + spacing.sm;
  /** Leaves room for the back button only, so the form fits above the keyboard. */
  const topWithKeyboard = backTop + controlSize.touchTarget + spacing.md;
  const top = isKeyboardVisible
    ? topWithKeyboard
    : contentTop * Math.min(1, height / DESIGN_HEIGHT);
  const pictureWidth = Math.max(DESIGN_WIDTH, width);

  return (
    <View style={[styles.fill, { backgroundColor: tokens.background }]}>
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.fill}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: top, paddingBottom: insets.bottom + spacing.sm },
          ]}
          keyboardShouldPersistTaps="handled"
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
          <View style={styles.form}>{children}</View>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {onBack ? (
        <Pressable
          style={[
            styles.back,
            {
              top: backTop,
              backgroundColor: tokens.backButton,
            },
          ]}
          onPress={onBack}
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
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  picture: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  subtitle: { marginTop: spacing.sm },
  form: { marginTop: spacing.xl },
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
