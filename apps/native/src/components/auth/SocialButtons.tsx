import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import Button from "@src/components/form/Button";
import { useTheme } from "@src/context/ThemeContext";
import type { useSocialSignIn } from "@src/hooks/useSocialSignIn";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";

type SocialButtonsProps = Pick<
  ReturnType<typeof useSocialSignIn>,
  | "isAppleShown"
  | "isGoogleShown"
  | "isBusy"
  | "signInWithApple"
  | "signInWithGoogle"
>;

const SocialButtons: React.FC<SocialButtonsProps> = ({
  isAppleShown,
  isGoogleShown,
  isBusy,
  signInWithApple,
  signInWithGoogle,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.row}>
      {isAppleShown ? (
        <View style={styles.button}>
          <Button
            label="Continue with Apple"
            variant="secondary"
            icon={<Ionicons name="logo-apple" size={26} color={tokens.text} />}
            isLabelHidden={isGoogleShown}
            onPress={signInWithApple}
          />
        </View>
      ) : null}
      {isGoogleShown ? (
        <View style={styles.button}>
          <Button
            label="Continue with Google"
            variant="secondary"
            icon={
              <Image
                source={AUTH_MEDIA.googleLogo}
                style={isAppleShown ? styles.logoAlone : styles.logo}
                fadeDuration={0}
              />
            }
            isLabelHidden={isAppleShown}
            isLoading={isBusy}
            onPress={() => void signInWithGoogle()}
          />
        </View>
      ) : null}
    </View>
  );
};

export default SocialButtons;

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md },
  button: { flex: 1 },
  logo: { width: 20, height: 20 },
  logoAlone: { width: 23, height: 23 },
});
