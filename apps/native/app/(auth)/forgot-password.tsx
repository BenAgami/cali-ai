import React from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";

import {
  requestPasswordResetSchema,
  type RequestPasswordResetValues,
} from "@repo/common";

import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import EmailField from "@src/components/auth/EmailField";
import Button from "@src/components/form/Button";
import TextLink from "@src/components/form/TextLink";
import { usePasswordResetRequest } from "@src/hooks/usePasswordReset";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";

const CONTENT_TOP = Platform.OS === "ios" ? 330 : 360;

const ForgotPasswordScreen: React.FC = () => {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const router = useRouter();
  const request = usePasswordResetRequest();
  const { control, handleSubmit } = useForm<RequestPasswordResetValues>({
    resolver: zodResolver(requestPasswordResetSchema),
    defaultValues: { email },
    shouldFocusError: false,
  });

  const { isBusy } = request;
  const backToLogin = () => router.dismissTo("/login");

  const submitWith = (
    onValid: (values: RequestPasswordResetValues) => void | Promise<void>,
  ) => {
    if (isBusy) return;
    Keyboard.dismiss();
    request.clearErrors();
    void handleSubmit(onValid)();
  };
  const sendCode = () => submitWith(request.handleRequestCode);

  return (
    <AuthScreenLayout
      picture={AUTH_MEDIA.pictures.requestPasswordReset}
      title="Reset your password."
      subtitle="Enter your email to get a 6-digit code."
      contentTop={CONTENT_TOP}
      onBack={backToLogin}
      isBackDisabled={isBusy}
      message={request.message}
      action={
        <Button
          label="Send code"
          loadingLabel="Sending code"
          isLoading={isBusy}
          onPress={sendCode}
        />
      }
      alternatives={
        <View style={styles.links}>
          <TextLink
            label="I already have a code"
            onPress={() => submitWith(request.handleUseExistingCode)}
            isDisabled={isBusy}
          />
        </View>
      }
      footer={
        <View style={styles.footer}>
          <TextLink
            label="Back to log in"
            onPress={backToLogin}
            isDisabled={isBusy}
          />
        </View>
      }
    >
      <View style={styles.field}>
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <EmailField
              value={field.value}
              onChangeText={(text) => {
                request.clearErrors();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              returnKeyType="go"
              onSubmitEditing={sendCode}
            />
          )}
        />
      </View>
    </AuthScreenLayout>
  );
};

export default ForgotPasswordScreen;

const styles = StyleSheet.create({
  field: { paddingBottom: spacing.xl },
  links: { alignItems: "center", marginTop: -4 },
  footer: { alignItems: "center" },
});
