import React, { useRef } from "react";
import {
  Keyboard,
  Platform,
  StyleSheet,
  type TextInput,
  View,
} from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";

import { requestPasswordResetSchema } from "@repo/common";

import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import AuthSuccessScreen from "@src/components/auth/AuthSuccessScreen";
import EmailInText from "@src/components/auth/EmailInText";
import PasswordRules from "@src/components/auth/PasswordRules";
import ResendCode from "@src/components/auth/ResendCode";
import Button from "@src/components/form/Button";
import CodeInput from "@src/components/form/CodeInput";
import InlineMessage from "@src/components/form/InlineMessage";
import TextField from "@src/components/form/TextField";
import TextLink from "@src/components/form/TextLink";
import {
  newPasswordSchema,
  usePasswordReset,
  type NewPasswordValues,
} from "@src/hooks/usePasswordReset";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";
import { toPasswordError } from "@src/utils/toPasswordError";

const CONTENT_TOP = Platform.OS === "ios" ? 196 : 232;

const ResetPasswordScreen: React.FC = () => {
  const {
    email = "",
    hasExistingCode,
    origin,
  } = useLocalSearchParams<{
    email?: string;
    hasExistingCode?: string;
    origin?: string;
  }>();
  const isUsingExistingCode = hasExistingCode === "true";
  const isFromSettings = origin === "settings";
  const router = useRouter();
  const reset = usePasswordReset(
    email,
    isUsingExistingCode,
    isFromSettings ? "settings" : "login",
  );
  const passwordRef = useRef<TextInput>(null);
  const passwordContainerRef = useRef<View>(null);
  const {
    control,
    formState: { errors },
    handleSubmit,
    resetField,
  } = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { code: "", newPassword: "" },
    shouldFocusError: false,
  });

  const isValidEmail = requestPasswordResetSchema.safeParse({ email }).success;
  if (!isValidEmail) {
    return (
      <Redirect
        href={isFromSettings ? "/settings" : "/(auth)/forgot-password"}
      />
    );
  }

  if (reset.isChanged) {
    return (
      <AuthSuccessScreen
        title="Password changed."
        subtitle="You’re logged in here. Every other device has been logged out."
        onContinue={reset.handleContinue}
      />
    );
  }

  const { isBusy } = reset;
  const { message } = reset.errors;
  const codeError = errors.code?.message ?? reset.errors.code;
  const passwordError = errors.newPassword?.message ?? reset.errors.password;

  const submit = () => {
    if (isBusy) return;
    Keyboard.dismiss();
    reset.clearErrors();
    void handleSubmit(reset.handleResetPassword)();
  };

  return (
    <AuthScreenLayout
      picture={AUTH_MEDIA.pictures.confirmPasswordReset}
      title="Set a new password."
      subtitle={
        isFromSettings ? (
          <>
            Enter the 6-digit code we sent to <EmailInText email={email} />.
            Check your spam folder too.
          </>
        ) : isUsingExistingCode ? (
          <>
            Enter the newest code we sent to <EmailInText email={email} />.
          </>
        ) : (
          <>
            If an account exists for <EmailInText email={email} />, we’ve sent a
            code. Check your spam folder too.
          </>
        )
      }
      contentTop={CONTENT_TOP}
      onBack={reset.handleBack}
      isBackDisabled={isBusy}
      hasMessageInForm={message !== undefined}
      fieldErrorCount={[codeError, passwordError].filter(Boolean).length}
      fieldWithHelp={{ input: passwordRef, container: passwordContainerRef }}
      action={
        <Button
          label="Set new password"
          loadingLabel="Saving"
          isLoading={reset.isSaving}
          onPress={submit}
        />
      }
      alternatives={
        isFromSettings ? null : (
          <View style={styles.links}>
            <TextLink
              label="Use a different email"
              onPress={reset.handleBack}
              isDisabled={isBusy}
            />
          </View>
        )
      }
      footer={
        isFromSettings ? null : (
          <View style={styles.footer}>
            <TextLink
              label="Back to log in"
              onPress={() => router.dismissTo("/login")}
              isDisabled={isBusy}
            />
          </View>
        )
      }
    >
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <CodeInput
            value={field.value}
            onChangeCode={(code) => {
              reset.clearErrors();
              field.onChange(code);
            }}
            error={codeError}
          />
        )}
      />
      <ResendCode
        secondsLeft={reset.secondsUntilResend}
        isDisabled={isBusy}
        onResend={() => void reset.handleResendCode(() => resetField("code"))}
      />
      {message ? (
        <View style={styles.message}>
          <InlineMessage message={message.text} tone={message.tone} />
        </View>
      ) : null}
      <Controller
        control={control}
        name="newPassword"
        render={({ field }) => (
          <View ref={passwordContainerRef} style={styles.password}>
            <TextField
              ref={passwordRef}
              label="New password"
              isPassword
              value={field.value}
              onChangeText={(text) => {
                reset.clearErrors();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={
                toPasswordError(field.value, errors.newPassword?.message) ??
                reset.errors.password
              }
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <PasswordRules password={field.value} />
          </View>
        )}
      />
    </AuthScreenLayout>
  );
};

export default ResetPasswordScreen;

const styles = StyleSheet.create({
  message: { marginTop: spacing.sm, marginBottom: spacing.sm },
  password: { marginTop: 4, marginBottom: spacing.xl, gap: spacing.md },
  links: { alignItems: "center", marginTop: -spacing.sm },
  footer: { alignItems: "center" },
});
