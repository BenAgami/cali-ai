import React from "react";

import { router } from "expo-router";

import { changeEmailSchema, type ChangeEmailValues } from "@repo/common";
import { AuthInput } from "@repo/ui";

import AuthCardScreen from "@src/components/AuthCardScreen";
import AuthFormFields, {
  type FieldConfig,
} from "@src/components/AuthFormFields";
import LinkButton from "@src/components/LinkButton";
import PrimaryButton from "@src/components/PrimaryButton";
import SignedOutRedirect from "@src/components/SignedOutRedirect";
import { EMAIL_CODE_INPUT_PROPS } from "@src/constants/emailCode";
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

const VerifyEmailScreen: React.FC = () => {
  const { token, isLoading } = useAuth();
  const verification = useEmailVerification();
  const { handleSignOut, isLoading: isSigningOut } = useLogout();

  if (isLoading) return null;
  if (!token) return <SignedOutRedirect />;

  const { email, hasSentCode, isBusy, secondsUntilResend } = verification;
  const address = email ?? "your email address";
  const sendLabel = hasSentCode ? "Resend code" : "Send code";

  return (
    <AuthCardScreen
      title="Verify your email"
      body={
        hasSentCode
          ? `Enter the 6-digit code we sent to ${address}.`
          : `To keep using Cali AI, verify ${address}. Tap "Send code" if you don't have a code yet.`
      }
      error={verification.error}
      footer={
        <>
          <LinkButton
            label="Log out"
            onPress={() => void handleSignOut()}
            isDisabled={isSigningOut}
          />
          <LinkButton
            label="Delete account"
            onPress={() => router.push("/delete-unverified-account")}
            isDisabled={isBusy || isSigningOut}
          />
        </>
      }
    >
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
            {...EMAIL_CODE_INPUT_PROPS}
            value={verification.code}
            onChangeText={verification.handleCodeChange}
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
        label={verification.isEditingEmail ? "Cancel" : "Use a different email"}
        onPress={verification.toggleEmailForm}
        isDisabled={isBusy}
      />
    </AuthCardScreen>
  );
};

export default VerifyEmailScreen;
