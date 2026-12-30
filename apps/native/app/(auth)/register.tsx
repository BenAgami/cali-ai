import React, { useRef } from "react";
import {
  Keyboard,
  Platform,
  StyleSheet,
  type TextInput,
  View,
} from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import {
  isPasswordRuleMet,
  PASSWORD_RULES,
  registerSchema,
  type RegisterValues,
} from "@repo/common";

import AuthLinkRow from "@src/components/auth/AuthLinkRow";
import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import EmailField from "@src/components/auth/EmailField";
import PasswordRules from "@src/components/auth/PasswordRules";
import SocialButtons from "@src/components/auth/SocialButtons";
import Button from "@src/components/form/Button";
import TextField from "@src/components/form/TextField";
import { PASSWORD_RULES_FIELD_ERROR } from "@src/constants/authMessages";
import { useAuthNavigation } from "@src/hooks/useAuthNavigation";
import { useRegister } from "@src/hooks/useRegister";
import { useSocialSignIn } from "@src/hooks/useSocialSignIn";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing } from "@src/theme/tokens";

const CONTENT_TOP = Platform.OS === "ios" ? 214 : 246;

/** The list below the field shows which rule is missing. */
const toPasswordError = (
  password: string,
  schemaError: string | undefined,
): string | undefined => {
  if (!schemaError) return undefined;
  return PASSWORD_RULES.every((rule) => isPasswordRuleMet(rule, password))
    ? schemaError
    : PASSWORD_RULES_FIELD_ERROR;
};

const RegisterScreen: React.FC = () => {
  const { backToWelcome, switchToLogin } = useAuthNavigation();
  const register = useRegister();
  const social = useSocialSignIn();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const passwordContainerRef = useRef<View>(null);
  const {
    control,
    formState: { errors },
    handleSubmit,
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
    shouldFocusError: false,
  });

  const isBusy = register.isBusy || social.isBusy;
  const emailError = errors.email?.message ?? register.emailError ?? undefined;
  const fieldErrorCount = [errors.name, emailError, errors.password].filter(
    Boolean,
  ).length;

  const clearMessages = () => {
    register.clearErrors();
    social.clearMessage();
  };

  const submit = () => {
    if (isBusy) return;
    Keyboard.dismiss();
    clearMessages();
    void handleSubmit(register.handleSignUp)();
  };

  const signInWithGoogle = async () => {
    if (isBusy) return;
    clearMessages();
    await social.signInWithGoogle();
  };

  return (
    <AuthScreenLayout
      picture={AUTH_MEDIA.pictures.register}
      title="Create your account."
      contentTop={CONTENT_TOP}
      onBack={backToWelcome}
      isBackDisabled={isBusy}
      message={register.message ?? social.message}
      fieldErrorCount={fieldErrorCount}
      fieldWithHelp={{ input: passwordRef, container: passwordContainerRef }}
      action={
        <Button
          label="Create account"
          loadingLabel="Creating account"
          isLoading={register.isBusy}
          onPress={submit}
        />
      }
      alternatives={
        <SocialButtons {...social} signInWithGoogle={signInWithGoogle} />
      }
      footer={
        <AuthLinkRow
          text="Already have an account?"
          linkLabel="Log in"
          onPressLink={switchToLogin}
          isDisabled={isBusy}
        />
      }
    >
      <View style={styles.fields}>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="Full name"
              value={field.value}
              onChangeText={(text) => {
                clearMessages();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              autoCapitalize="words"
              autoCorrect={false}
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <EmailField
              ref={emailRef}
              value={field.value}
              onChangeText={(text) => {
                clearMessages();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={emailError}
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
            <View ref={passwordContainerRef} style={styles.password}>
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
                error={toPasswordError(field.value, fieldState.error?.message)}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={submit}
              />
              <PasswordRules password={field.value} />
            </View>
          )}
        />
      </View>
    </AuthScreenLayout>
  );
};

export default RegisterScreen;

const styles = StyleSheet.create({
  fields: { gap: spacing.md, paddingBottom: spacing.xl },
  password: { gap: spacing.md },
});
