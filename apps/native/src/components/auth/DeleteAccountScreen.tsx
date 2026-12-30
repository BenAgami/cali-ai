import React from "react";
import {
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import AuthScreenLayout from "@src/components/auth/AuthScreenLayout";
import EmailInText from "@src/components/auth/EmailInText";
import ResendCode from "@src/components/auth/ResendCode";
import Button from "@src/components/form/Button";
import CodeInput from "@src/components/form/CodeInput";
import InlineMessage from "@src/components/form/InlineMessage";
import TextLink from "@src/components/form/TextLink";
import { OTHER_PHONE_REMINDERS_NOTE } from "@src/constants/accountDeletionMessages";
import { SUPPORT_EMAIL } from "@src/constants/support";
import { useTheme } from "@src/context/ThemeContext";
import {
  type DeleteAccountOrigin,
  useDeleteAccount,
} from "@src/hooks/useDeleteAccount";
import { AUTH_MEDIA } from "@src/media/authMedia";
import { spacing, typography } from "@src/theme/tokens";

const INTRO_TOP = Platform.OS === "ios" ? 510 : 538;
const INTRO_PICTURE_OVERLAP = Platform.OS === "ios" ? 6 : -22;
const INTRO_PICTURE_FADE = [0.88, 0.98] as const;
const CODE_TOP = Platform.OS === "ios" ? 336 : 364;
const CODE_PICTURE_FADE = [0.66, 0.98] as const;

type DeleteAccountScreenProps = { origin: DeleteAccountOrigin };

const DeleteAccountScreen: React.FC<DeleteAccountScreenProps> = ({
  origin,
}) => {
  const { tokens } = useTheme();
  const { fontScale } = useWindowDimensions();
  const deletion = useDeleteAccount(origin);
  const { errors, isBusy, pendingAction } = deletion;
  const email = <EmailInText email={deletion.email ?? "your email address"} />;

  const deleteAccount = () => {
    Keyboard.dismiss();
    void deletion.handleDelete();
  };

  // The account may already be gone, so the app can't promise to keep it.
  const keepButton = deletion.isOutcomeUnknown ? null : (
    <Button
      label="Keep my account"
      variant="secondary"
      onPress={deletion.handleKeepAccount}
      isDisabled={isBusy}
    />
  );
  const supportLink = deletion.hasMailAppFailed ? (
    <Text
      style={[
        typography.message,
        styles.supportAddress,
        { color: tokens.textSecondary },
      ]}
      accessibilityLiveRegion="polite"
      selectable
    >
      Email us at {SUPPORT_EMAIL}
    </Text>
  ) : deletion.canContactSupport ? (
    <TextLink
      label="Contact support"
      onPress={deletion.contactSupport}
      isDisabled={isBusy}
    />
  ) : null;

  if (deletion.step === "intro") {
    return (
      <AuthScreenLayout
        key="intro"
        picture={AUTH_MEDIA.pictures.deleteAccount}
        pictureFade={INTRO_PICTURE_FADE}
        pictureOverlap={INTRO_PICTURE_OVERLAP}
        title="Delete your account?"
        subtitle={
          <>This can’t be undone. We’ll email a code to {email} to confirm.</>
        }
        // Keeps the main button on the screen when the text is large.
        contentTop={INTRO_TOP / Math.max(1, fontScale)}
        onBack={deletion.handleKeepAccount}
        isBackDisabled={isBusy}
        message={errors.message}
        action={
          <Button
            label="Email me a code"
            loadingLabel="Sending code"
            isLoading={pendingAction === "send"}
            onPress={() => void deletion.handleSendCode()}
          />
        }
        alternatives={
          <>
            {keepButton}
            <View style={styles.links}>
              {deletion.canChangeEmail ? (
                <TextLink
                  label="Use a different email"
                  onPress={deletion.handleChangeEmail}
                  isDisabled={isBusy}
                />
              ) : null}
              {supportLink}
            </View>
          </>
        }
      >
        <View style={styles.intro}>
          {deletion.canHaveReminders && !errors.message ? (
            <Text
              style={[
                typography.message,
                styles.note,
                { color: tokens.textSecondary },
              ]}
            >
              {OTHER_PHONE_REMINDERS_NOTE}
            </Text>
          ) : null}
        </View>
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout
      key="code"
      picture={AUTH_MEDIA.pictures.deleteAccountCode}
      pictureFade={CODE_PICTURE_FADE}
      title="Check your email."
      subtitle={
        <>
          Enter the 6-digit code we sent to {email} to delete your account for
          good.
        </>
      }
      contentTop={CODE_TOP}
      onBack={deletion.handleKeepAccount}
      isBackDisabled={isBusy}
      hasMessageInForm={errors.message !== undefined}
      fieldErrorCount={errors.code ? 1 : 0}
      action={
        <Button
          label="Delete my account"
          loadingLabel="Deleting your account"
          variant="danger"
          isLoading={pendingAction === "delete"}
          isDisabled={
            pendingAction !== "delete" && (isBusy || !deletion.isCodeComplete)
          }
          onPress={deleteAccount}
        />
      }
      alternatives={
        <>
          {keepButton}
          <View style={styles.links}>{supportLink}</View>
        </>
      }
    >
      <CodeInput
        value={deletion.code}
        onChangeCode={deletion.handleCodeChange}
        error={errors.code}
        isDisabled={isBusy}
      />
      {errors.message ? (
        <View style={styles.message}>
          <InlineMessage
            message={errors.message.text}
            tone={errors.message.tone}
          />
        </View>
      ) : null}
      <View style={styles.resend}>
        {errors.isDailyLimitReached ? null : (
          <ResendCode
            secondsLeft={deletion.secondsUntilResend}
            isDisabled={isBusy}
            onResend={() => void deletion.handleSendCode()}
          />
        )}
      </View>
    </AuthScreenLayout>
  );
};

export default DeleteAccountScreen;

const styles = StyleSheet.create({
  intro: { paddingBottom: spacing.sm },
  note: { marginBottom: spacing.sm },
  message: { marginTop: spacing.lg },
  resend: { paddingBottom: 10 },
  supportAddress: { textAlign: "center", paddingVertical: spacing.md },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 28,
    marginTop: spacing.sm,
  },
});
