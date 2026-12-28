import React from "react";

import { useLocalSearchParams, useRouter } from "expo-router";

import {
  requestPasswordResetSchema,
  type RequestPasswordResetValues,
} from "@repo/common";

import AuthCardScreen from "@src/components/AuthCardScreen";
import AuthFormFields, {
  type FieldConfig,
} from "@src/components/AuthFormFields";
import LinkButton from "@src/components/LinkButton";
import PrimaryButton from "@src/components/PrimaryButton";
import { usePasswordResetRequest } from "@src/hooks/usePasswordReset";

const emailFields: FieldConfig<RequestPasswordResetValues>[] = [
  {
    name: "email",
    label: "Email",
    icon: "mail",
    placeholder: "you@example.com",
    keyboardType: "email-address",
    autoCapitalize: "none",
  },
];

const ForgotPasswordScreen: React.FC = () => {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const { error, isBusy, handleRequestCode, handleUseExistingCode } =
    usePasswordResetRequest();
  const router = useRouter();

  return (
    <AuthCardScreen
      title="Reset your password"
      body="Enter your email to get a 6-digit code."
      error={error}
      footer={
        <LinkButton
          label="Back to sign in"
          onPress={() => router.dismissTo("/login")}
          isDisabled={isBusy}
        />
      }
    >
      <AuthFormFields
        schema={requestPasswordResetSchema}
        defaultValues={{ email }}
        fields={emailFields}
        onSubmit={handleRequestCode}
        renderSubmit={(submit, _clearField, submitWith) => (
          <>
            <PrimaryButton
              label="Continue"
              onPress={submit}
              isDisabled={isBusy}
            />
            <LinkButton
              label="I already have a code"
              onPress={() => submitWith(handleUseExistingCode)}
              isDisabled={isBusy}
            />
          </>
        )}
      />
    </AuthCardScreen>
  );
};

export default ForgotPasswordScreen;
