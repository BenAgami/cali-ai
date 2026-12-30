import React from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AthletePicture from "@src/components/auth/AthletePicture";
import Button from "@src/components/form/Button";
import { useTheme } from "@src/context/ThemeContext";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing, typography } from "@src/theme/tokens";
import { fitToPhone } from "@src/utils/fitToPhone";

const TITLE_TOP = Platform.OS === "ios" ? 512 : 532;
const BUTTON_BOTTOM = Platform.OS === "ios" ? 44 : 48;
const PICTURE_HEIGHT = 520;
const PICTURE_FADE = [0.9, 1] as const;

type AuthSuccessScreenProps = {
  title: string;
  subtitle?: string;
  onContinue: () => void;
};

/** The last step of a flow. The user leaves it only with "Continue". */
const AuthSuccessScreen: React.FC<AuthSuccessScreenProps> = ({
  title,
  subtitle,
  onContinue,
}) => {
  const { currentTheme, tokens } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.fill, { backgroundColor: tokens.background }]}>
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: fitToPhone(TITLE_TOP, height),
            paddingBottom: Math.max(BUTTON_BOTTOM, insets.bottom + spacing.sm),
          },
        ]}
        bounces={false}
      >
        <AthletePicture
          picture={AUTH_MEDIA.pictures.success}
          height={fitToPhone(PICTURE_HEIGHT, height)}
          fade={PICTURE_FADE}
          accessibilityLabel="An athlete with their chin over the bar"
        />
        <Text
          style={[
            typography.successTitle,
            styles.title,
            { color: tokens.text },
          ]}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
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
        <View style={styles.action}>
          <Button label="Continue" onPress={onContinue} />
        </View>
      </ScrollView>
    </View>
  );
};

export default AuthSuccessScreen;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  /** Makes up for the extra line height, so the text stays in its place. */
  title: { marginVertical: -4 },
  subtitle: { marginTop: spacing.sm },
  action: { marginTop: "auto", paddingTop: spacing.xl },
});
