import React, { useState } from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AuthLinkRow from "@src/components/auth/AuthLinkRow";
import PullUpCue from "@src/components/auth/PullUpCue";
import SocialButtons from "@src/components/auth/SocialButtons";
import WelcomeHero from "@src/components/auth/WelcomeHero";
import Button from "@src/components/form/Button";
import InlineMessage from "@src/components/form/InlineMessage";
import { PRIVACY_POLICY_URL } from "@src/constants/support";
import { useTheme } from "@src/context/ThemeContext";
import { useAuthNavigation } from "@src/hooks/useAuthNavigation";
import { useIsReduceMotionOn } from "@src/hooks/useIsReduceMotionOn";
import { useSocialSignIn } from "@src/hooks/useSocialSignIn";
import type { PullUpPhase } from "@src/media/authMedia";
import { controlSize, spacing, typography } from "@src/theme/tokens";

/** The height of everything below the athlete on the design. */
const CONTENT_HEIGHT = 438;
/** Keeps some of the athlete in view when large text fills the screen. */
const MIN_HERO_HEIGHT = 200;

/** The title is large already, and must keep its two lines. */
const MAX_TITLE_SCALE = 1.2;

const openPrivacyPolicy = () => {
  if (PRIVACY_POLICY_URL) void Linking.openURL(PRIVACY_POLICY_URL);
};

const WelcomeScreen: React.FC = () => {
  const { currentTheme, tokens } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { openLogin, openRegister } = useAuthNavigation();
  const social = useSocialSignIn();
  const isStill = useIsReduceMotionOn();
  const [phase, setPhase] = useState<PullUpPhase | null>("hang");
  const [heroHeight, setHeroHeight] = useState(height - CONTENT_HEIGHT);

  return (
    <View style={[styles.fill, { backgroundColor: tokens.background }]}>
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) },
        ]}
        bounces={false}
      >
        <WelcomeHero
          availableHeight={heroHeight}
          isStill={isStill}
          onPhaseChange={setPhase}
          onPosterReady={SplashScreen.hide}
        />
        <View
          style={[styles.hero, { paddingTop: insets.top + spacing.xl }]}
          onLayout={({ nativeEvent }) =>
            setHeroHeight(nativeEvent.layout.height)
          }
        >
          <View style={styles.topRow}>
            <Text style={[typography.brand, { color: tokens.text }]}>
              Cali AI
            </Text>
            <PullUpCue phase={isStill ? "top" : phase} />
          </View>
        </View>

        <Text
          style={[
            Platform.OS === "ios"
              ? typography.displayCompact
              : typography.display,
            styles.centered,
            { color: tokens.text },
          ]}
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_TITLE_SCALE}
        >
          {"Film your set.\nFix your form."}
        </Text>
        <Text
          style={[
            typography.body,
            styles.centered,
            styles.subtitle,
            { color: tokens.textSecondary },
          ]}
        >
          {"Every rep checked.\nEvery mistake caught.\nEvery win celebrated."}
        </Text>

        <View style={styles.actions}>
          {social.message ? (
            <InlineMessage
              message={social.message.text}
              tone={social.message.tone}
            />
          ) : null}
          <Button
            label="Create account"
            onPress={openRegister}
            isDisabled={social.isBusy}
          />
          <SocialButtons {...social} />
        </View>

        <View style={styles.login}>
          <AuthLinkRow
            text="Already have an account?"
            linkLabel="Log in"
            onPressLink={openLogin}
            isDisabled={social.isBusy}
          />
        </View>
        {PRIVACY_POLICY_URL || __DEV__ ? (
          <Pressable
            style={styles.legal}
            onPress={openPrivacyPolicy}
            accessibilityRole="link"
          >
            <Text
              style={[
                typography.legal,
                styles.legalText,
                { color: tokens.textSecondary },
              ]}
            >
              Privacy Policy
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
};

export default WelcomeScreen;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  hero: { flexGrow: 1, minHeight: MIN_HERO_HEIGHT },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  centered: { textAlign: "center" },
  subtitle: { marginTop: spacing.md },
  actions: { marginTop: Platform.OS === "ios" ? 22 : 26, gap: spacing.md },
  login: { marginTop: spacing.xs },
  legal: {
    minHeight: controlSize.touchTarget,
    marginTop: -spacing.sm,
    paddingHorizontal: spacing.md,
    alignSelf: "center",
    justifyContent: "center",
  },
  legalText: { textDecorationLine: "underline" },
});
