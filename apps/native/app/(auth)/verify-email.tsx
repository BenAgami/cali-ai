import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { LinearGradient } from "expo-linear-gradient";
import { Redirect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";

import {
  changeEmailSchema,
  EMAIL_CODE_LENGTH,
  type ChangeEmailValues,
} from "@repo/common";
import { AuthHeader, AuthInput } from "@repo/ui";

import AuthFormFields, {
  type FieldConfig,
} from "@src/components/AuthFormFields";
import { useAuth } from "@src/context/AuthContext";
import { useEmailVerification } from "@src/hooks/useEmailVerification";
import { useLogout } from "@src/hooks/useLogout";

const emailFields: FieldConfig<ChangeEmailValues>[] = [
  {
    name: "email",
    label: "New email",
    icon: "mail",
    placeholder: "you@example.com",
    keyboardType: "email-address",
    autoCapitalize: "none",
  },
];

type ActionProps = {
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
};

const PrimaryButton: React.FC<ActionProps> = ({
  label,
  onPress,
  isDisabled = false,
}) => (
  <Pressable
    style={({ pressed }) => [
      styles.primaryButton,
      (pressed || isDisabled) && styles.dimmed,
    ]}
    onPress={onPress}
    disabled={isDisabled}
    accessibilityRole="button"
  >
    <Text style={styles.primaryText}>{label}</Text>
  </Pressable>
);

const LinkButton: React.FC<ActionProps> = ({
  label,
  onPress,
  isDisabled = false,
}) => (
  <Pressable
    style={({ pressed }) => [
      styles.linkButton,
      (pressed || isDisabled) && styles.dimmed,
    ]}
    onPress={onPress}
    disabled={isDisabled}
    accessibilityRole="button"
  >
    <Text style={styles.linkText}>{label}</Text>
  </Pressable>
);

const VerifyEmailScreen: React.FC = () => {
  const { token, isLoading } = useAuth();
  const router = useRouter();
  const verification = useEmailVerification();
  const { handleSignOut, isLoading: isSigningOut } = useLogout();

  if (isLoading) return null;
  if (!token) return <Redirect href="/(auth)/login" />;

  const { email, hasSentCode, isBusy, secondsUntilResend } = verification;
  const address = email ?? "your email address";
  const sendLabel = hasSentCode ? "Resend code" : "Send code";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.fill}
    >
      <StatusBar style="light" />
      <LinearGradient
        colors={["#1e1b4b", "#581c87", "#0f172a"]}
        style={styles.fill}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AuthHeader title="Verify your email" />
          <Text style={styles.body}>
            {hasSentCode
              ? `Enter the 6-digit code we sent to ${address}.`
              : `To keep using Cali AI, verify ${address}. Tap "Send code" if you don't have a code yet.`}
          </Text>

          <View style={styles.card}>
            {verification.error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {verification.error}
              </Text>
            ) : null}

            {verification.isEditingEmail ? (
              <AuthFormFields
                schema={changeEmailSchema}
                defaultValues={{ email: "" }}
                fields={emailFields}
                onSubmit={verification.handleChangeEmail}
                renderSubmit={(submit) => (
                  <PrimaryButton
                    label="Change email"
                    onPress={submit}
                    isDisabled={isBusy}
                  />
                )}
              />
            ) : (
              <>
                <AuthInput
                  label="Code"
                  icon="lock"
                  placeholder="123456"
                  value={verification.code}
                  onChangeText={verification.handleCodeChange}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={EMAIL_CODE_LENGTH}
                />
                <PrimaryButton
                  label="Verify"
                  onPress={() => void verification.handleConfirm()}
                  isDisabled={!verification.canConfirm}
                />
                <LinkButton
                  label={
                    secondsUntilResend > 0
                      ? `${sendLabel} in ${secondsUntilResend}s`
                      : sendLabel
                  }
                  onPress={() => void verification.handleSendCode()}
                  isDisabled={!verification.canSendCode}
                />
              </>
            )}

            <LinkButton
              label={
                verification.isEditingEmail
                  ? "Cancel"
                  : "Wrong email? Change it"
              }
              onPress={verification.toggleEmailForm}
              isDisabled={isBusy}
            />
          </View>

          <LinkButton
            label="Log out"
            onPress={() => void handleSignOut()}
            isDisabled={isSigningOut}
          />
          <LinkButton
            label="Delete account"
            onPress={() => router.push("/delete-unverified-account")}
          />
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
};

export default VerifyEmailScreen;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  body: {
    color: "rgba(233, 213, 255, 0.85)",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 24,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    marginBottom: 16,
  },
  error: {
    color: "#E57373",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
  },
  primaryButton: {
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#7c3aed",
  },
  primaryText: { color: "#ffffff", fontSize: 16, fontWeight: "600" },
  linkButton: { paddingVertical: 12, alignItems: "center" },
  linkText: { color: "#d8b4fe", fontSize: 14, fontWeight: "500" },
  dimmed: { opacity: 0.5 },
});
