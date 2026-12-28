import React from "react";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { requestPasswordResetSchema } from "@repo/common";

import AuthCardScreen from "@src/components/AuthCardScreen";
import AuthFormFields, {
  type FieldConfig,
} from "@src/components/AuthFormFields";
import LinkButton from "@src/components/LinkButton";
import PrimaryButton from "@src/components/PrimaryButton";
import { EMAIL_CODE_INPUT_PROPS } from "@src/constants/emailCode";
import {
  newPasswordSchema,
  usePasswordReset,
  type NewPasswordValues,
} from "@src/hooks/usePasswordReset";
import { toEmailCodeInput } from "@src/utils/toEmailCodeInput";

const newPasswordFields: FieldConfig<NewPasswordValues>[] = [
  {
    name: "code",
    ...EMAIL_CODE_INPUT_PROPS,
    formatText: toEmailCodeInput,
  },
  {
    name: "newPassword",
    label: "New password",
    icon: "lock",
    placeholder: "••••••••",
    secureTextEntry: true,
    textContentType: "newPassword",
    autoComplete: "new-password",
  },
];

const ResetPasswordScreen: React.FC = () => {
  const { email = "", hasExistingCode } = useLocalSearchParams<{
    email?: string;
    hasExistingCode?: string;
  }>();
  const isUsingExistingCode = hasExistingCode === "true";
  const reset = usePasswordReset(email, isUsingExistingCode);
  const router = useRouter();

  const isValidEmail = requestPasswordResetSchema.safeParse({ email }).success;
  if (!isValidEmail) return <Redirect href="/(auth)/forgot-password" />;

  return (
    <AuthCardScreen
      title="Choose a new password"
      body={
        isUsingExistingCode
          ? `Enter the newest code we sent to ${email}.`
          : `If an account exists for ${email}, we've sent a code. Check your spam folder too.`
      }
      error={reset.error}
      footer={
        <LinkButton
          label="Back to sign in"
          onPress={() => router.dismissTo("/login")}
          isDisabled={reset.isBusy}
        />
      }
    >
      <AuthFormFields
        schema={newPasswordSchema}
        defaultValues={{ code: "", newPassword: "" }}
        fields={newPasswordFields}
        onSubmit={reset.handleResetPassword}
        renderSubmit={(submit, clearField) => (
          <>
            <PrimaryButton
              label="Set new password"
              onPress={submit}
              isDisabled={reset.isBusy}
            />
            <LinkButton
              label={
                reset.secondsUntilResend > 0
                  ? `Resend code in ${reset.secondsUntilResend}s`
                  : "Resend code"
              }
              onPress={() =>
                void reset.handleResendCode(() => clearField("code"))
              }
              isDisabled={!reset.canResendCode}
            />
            <LinkButton
              label="Use a different email"
              onPress={() => router.dismissTo("/forgot-password")}
              isDisabled={reset.isBusy}
            />
          </>
        )}
      />
    </AuthCardScreen>
  );
};

export default ResetPasswordScreen;
