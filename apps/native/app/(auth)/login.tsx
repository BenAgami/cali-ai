import React, { useRef } from "react";
import {
  Keyboard,
  Platform,
  StyleSheet,
  type TextInput,
  View,
} from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";

import { loginSchema, type LoginValues } from "@repo/common";

import AuthLinkRow from "@src/components/auth/AuthLinkRow";
import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import EmailField from "@src/components/auth/EmailField";
import SocialButtons from "@src/components/auth/SocialButtons";
import Button from "@src/components/form/Button";
import TextField from "@src/components/form/TextField";
import TextLink from "@src/components/form/TextLink";
import { useAuthNavigation } from "@src/hooks/useAuthNavigation";
import { useLogin } from "@src/hooks/useLogin";
import { useSocialSignIn } from "@src/hooks/useSocialSignIn";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";

const CONTENT_TOP = Platform.OS === "ios" ? 248 : 290;

const LoginScreen: React.FC = () => {
  const router = useRouter();
  const { backToWelcome, switchToRegister } = useAuthNavigation();
  const login = useLogin();
  const social = useSocialSignIn();
  const passwordRef = useRef<TextInput>(null);
  const { control, getValues, handleSubmit } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    shouldFocusError: false,
  });

  const isBusy = login.isBusy || social.isBusy;

  const clearMessages = () => {
    login.clearMessage();
    social.clearMessage();
  };

  const submit = () => {
    if (isBusy) return;
    Keyboard.dismiss();
    clearMessages();
    void handleSubmit(login.handleSignIn)();
  };

  const signInWithGoogle = async () => {
    if (isBusy) return;
    clearMessages();
    await social.signInWithGoogle();
  };

  return (
    <AuthScreenLayout
      picture={AUTH_MEDIA.pictures.login}
      title="Welcome back."
      contentTop={CONTENT_TOP}
      onBack={backToWelcome}
      isBackDisabled={isBusy}
      message={login.message ?? social.message}
      action={
        <Button
          label="Log in"
          loadingLabel="Logging in"
          isLoading={login.isBusy}
          onPress={submit}
        />
      }
      alternatives={
        <SocialButtons {...social} signInWithGoogle={signInWithGoogle} />
      }
      footer={
        <AuthLinkRow
          text="New to Cali AI?"
          linkLabel="Create account"
          onPressLink={switchToRegister}
          isDisabled={isBusy}
        />
      }
    >
      <View style={styles.fields}>
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <EmailField
              value={field.value}
              onChangeText={(text) => {
                clearMessages();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <TextField
              ref={passwordRef}
              label="Password"
              isPassword
              value={field.value}
              onChangeText={(text) => {
                clearMessages();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          )}
        />
      </View>
      <View style={styles.forgot}>
        <TextLink
          label="Forgot password?"
          isDisabled={isBusy}
          onPress={() =>
            router.push({
              pathname: "/forgot-password",
              params: { email: getValues("email") },
            })
          }
        />
      </View>
    </AuthScreenLayout>
  );
};

export default LoginScreen;

const styles = StyleSheet.create({
  fields: { gap: spacing.lg },
  forgot: { alignItems: "flex-end" },
});
