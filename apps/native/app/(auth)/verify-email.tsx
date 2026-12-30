import React, { useEffect } from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { changeEmailSchema, type ChangeEmailValues } from "@repo/common";

import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import AuthSuccessScreen from "@src/components/auth/AuthSuccessScreen";
import EmailField from "@src/components/auth/EmailField";
import EmailInText from "@src/components/auth/EmailInText";
import ResendCode from "@src/components/auth/ResendCode";
import Button from "@src/components/form/Button";
import CodeInput from "@src/components/form/CodeInput";
import InlineMessage from "@src/components/form/InlineMessage";
import TextLink from "@src/components/form/TextLink";
import SignedOutRedirect from "@src/components/SignedOutRedirect";
import { useAuth } from "@src/context/AuthContext";
import { useEmailVerification } from "@src/hooks/useEmailVerification";
import { useLogout } from "@src/hooks/useLogout";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";

const CONTENT_TOP = Platform.OS === "ios" ? 306 : 330;

const VerifyEmailScreen: React.FC = () => {
  const { token, isLoading } = useAuth();
  const verification = useEmailVerification();
  const { handleSignOut, isLoading: isSigningOut } = useLogout();
  const emailForm = useForm<ChangeEmailValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { email: "" },
    shouldFocusError: false,
  });

  const { reset: resetEmailForm } = emailForm;
  const isChangingEmail = verification.step === "change";
  useEffect(() => {
    if (isChangingEmail) resetEmailForm();
  }, [isChangingEmail, resetEmailForm]);

  if (isLoading) return null;
  if (!token) return <SignedOutRedirect />;

  if (verification.isVerified) {
    return (
      <AuthSuccessScreen
        title="You’re verified."
        subtitle={
          verification.isNewUser ? "Next, your body metrics." : undefined
        }
        onContinue={verification.handleContinue}
      />
    );
  }

  const { errors, pendingAction } = verification;
  const isLocked = verification.isBusy || isSigningOut;
  const email = (
    <EmailInText email={verification.email ?? "your email address"} />
  );

  const confirm = () => {
    Keyboard.dismiss();
    void verification.handleConfirm();
  };

  const changeEmail = () => {
    if (isLocked) return;
    Keyboard.dismiss();
    verification.clearErrors();
    void emailForm.handleSubmit(verification.handleChangeEmail)();
  };

  const message = errors.message ? (
    <InlineMessage message={errors.message.text} tone={errors.message.tone} />
  ) : null;

  const differentEmailLink = (
    <TextLink
      label="Use a different email"
      onPress={verification.openEmailForm}
      isDisabled={isLocked}
    />
  );

  const content = {
    send: {
      title: "Verify your email.",
      subtitle: (
        <>
          To keep using Cali AI, verify {email}. We’ll send you a 6-digit code.
        </>
      ),
      form: message ? <View style={styles.form}>{message}</View> : null,
      action: (
        <Button
          label="Send code"
          loadingLabel="Sending code"
          isLoading={pendingAction === "send"}
          isDisabled={isLocked && pendingAction !== "send"}
          onPress={() => void verification.handleSendCode()}
        />
      ),
      links: <View style={styles.links}>{differentEmailLink}</View>,
    },
    code: {
      title: "Check your email.",
      subtitle: <>Enter the 6-digit code we sent to {email}.</>,
      form: (
        <View style={styles.form}>
          <CodeInput
            value={verification.code}
            onChangeCode={verification.handleCodeChange}
            error={errors.code}
          />
          {message}
        </View>
      ),
      action: (
        <Button
          label="Verify"
          loadingLabel="Verifying"
          isLoading={pendingAction === "confirm"}
          isDisabled={
            pendingAction !== "confirm" &&
            (isLocked || !verification.isCodeComplete)
          }
          onPress={confirm}
        />
      ),
      links: (
        <View style={styles.codeLinks}>
          {errors.isDailyLimitReached ? null : (
            <ResendCode
              secondsLeft={verification.secondsUntilResend}
              isDisabled={isLocked}
              onResend={() => void verification.handleSendCode()}
            />
          )}
          {differentEmailLink}
        </View>
      ),
    },
    change: {
      title: "Change your email.",
      subtitle: "We’ll send a new code to this address.",
      form: (
        <View style={styles.form}>
          <Controller
            control={emailForm.control}
            name="email"
            render={({ field, fieldState }) => (
              <EmailField
                label="New email"
                value={field.value}
                onChangeText={(text) => {
                  verification.clearErrors();
                  field.onChange(text);
                }}
                onBlur={field.onBlur}
                error={fieldState.error?.message ?? errors.email}
                returnKeyType="go"
                onSubmitEditing={changeEmail}
              />
            )}
          />
          {message}
        </View>
      ),
      action: (
        <Button
          label="Change email"
          loadingLabel="Changing email"
          isLoading={pendingAction === "change"}
          isDisabled={isLocked && pendingAction !== "change"}
          onPress={changeEmail}
        />
      ),
      links: (
        <View style={styles.links}>
          <TextLink
            label="Cancel"
            onPress={verification.closeEmailForm}
            isDisabled={isLocked}
          />
        </View>
      ),
    },
  }[verification.step];

  return (
    <AuthScreenLayout
      picture={AUTH_MEDIA.pictures.verifyEmail}
      title={content.title}
      subtitle={content.subtitle}
      contentTop={CONTENT_TOP}
      action={content.action}
      alternatives={content.links}
      footer={
        <View style={styles.footer}>
          <TextLink
            label="Log out"
            onPress={() => void handleSignOut()}
            isDisabled={isLocked}
          />
          <TextLink
            label="Delete account"
            onPress={verification.openDeleteAccount}
            isDisabled={isLocked}
          />
        </View>
      }
    >
      {content.form}
    </AuthScreenLayout>
  );
};

export default VerifyEmailScreen;

const styles = StyleSheet.create({
  form: { gap: spacing.lg, paddingBottom: spacing.xl },
  links: { alignItems: "center", marginTop: -4 },
  codeLinks: { alignItems: "center", marginTop: -spacing.md },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 28,
  },
});
