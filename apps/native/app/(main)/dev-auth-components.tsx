import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";

import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import EmailField from "@src/components/auth/EmailField";
import PasswordRules from "@src/components/auth/PasswordRules";
import Button from "@src/components/form/Button";
import CodeInput from "@src/components/form/CodeInput";
import InlineMessage from "@src/components/form/InlineMessage";
import TextField from "@src/components/form/TextField";
import { useTheme } from "@src/context/ThemeContext";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";

const PICTURE_NAMES = Object.keys(
  AUTH_MEDIA.pictures,
) as (keyof typeof AUTH_MEDIA.pictures)[];

const noop = () => {};

const DevAuthComponents: React.FC = () => {
  const router = useRouter();
  const { toggleTheme } = useTheme();
  const [pictureIndex, setPictureIndex] = useState(0);
  const [hasErrors, setHasErrors] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");

  if (!__DEV__) return <Redirect href="/" />;

  const pictureName = PICTURE_NAMES[pictureIndex] ?? "login";

  return (
    <AuthScreenLayout
      picture={AUTH_MEDIA.pictures[pictureName]}
      title="Auth components."
      subtitle={`Picture: ${pictureName}`}
      contentTop={290}
      onBack={() => router.back()}
      footer={
        <Button
          label="Switch theme"
          variant="secondary"
          onPress={() => {
            void toggleTheme();
          }}
        />
      }
    >
      <View style={styles.list}>
        <Button
          label="Next picture"
          onPress={() =>
            setPictureIndex((index) => (index + 1) % PICTURE_NAMES.length)
          }
        />
        <Button
          label={hasErrors ? "Hide errors" : "Show errors"}
          variant="secondary"
          onPress={() => setHasErrors((isShown) => !isShown)}
        />
        <InlineMessage message="That email and password don’t match. Check them, or reset your password." />
        <InlineMessage
          tone="info"
          message="You’re offline. Connect to the internet and try again."
        />
        <EmailField
          value={email}
          onChangeText={setEmail}
          error={
            hasErrors ? "Enter a valid email, like you@example.com." : undefined
          }
        />
        <TextField
          label="Password"
          isPassword
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          error={
            hasErrors
              ? "Your password still needs the unticked rules below."
              : undefined
          }
        />
        <PasswordRules password={password} />
        <CodeInput
          value={code}
          onChangeCode={setCode}
          error={
            hasErrors
              ? "This code is wrong or has expired. Check it, or ask for a new one."
              : undefined
          }
        />
        <Button
          label="Log in"
          loadingLabel="Logging in"
          isLoading
          onPress={noop}
        />
        <Button label="Verify" isDisabled onPress={noop} />
        <Button label="Delete my account" variant="danger" onPress={noop} />
      </View>
    </AuthScreenLayout>
  );
};

export default DevAuthComponents;

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
});
