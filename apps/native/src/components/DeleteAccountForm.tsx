import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import SupportContact from "@src/components/SupportContact";
import {
  DELETE_ACCOUNT_INTRO,
  DELETE_ACCOUNT_REMINDERS_NOTE,
  DELETE_ACCOUNT_WRONG_EMAIL_NOTE,
  DELETED_DATA_ITEMS,
} from "@src/constants/accountDeletionMessages";
import {
  EMAIL_CODE_INPUT_PROPS,
  EMAIL_CODE_TEXT_INPUT_PROPS,
} from "@src/constants/emailCode";
import { useTheme } from "@src/context/ThemeContext";
import { useDeleteAccount } from "@src/hooks/useDeleteAccount";
import { baseColors } from "@src/theme/colors";

type ActionButtonProps = {
  label: string;
  color: string;
  isLoading: boolean;
  isDisabled: boolean;
  onPress: () => void;
};

const ActionButton: React.FC<ActionButtonProps> = ({
  label,
  color,
  isLoading,
  isDisabled,
  onPress,
}) => (
  <Pressable
    style={({ pressed }) => [
      styles.button,
      { backgroundColor: color, opacity: pressed || isDisabled ? 0.6 : 1 },
    ]}
    onPress={onPress}
    disabled={isDisabled}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    {isLoading ? (
      <ActivityIndicator color={baseColors.white} />
    ) : (
      <Text style={styles.buttonText}>{label}</Text>
    )}
  </Pressable>
);

const DeleteAccountForm: React.FC = () => {
  const { colors } = useTheme();
  const {
    address,
    canChangeEmail,
    code,
    error,
    isBusy,
    isSending,
    isDeleting,
    hasSentCode,
    secondsUntilResend,
    canSendCode,
    canDelete,
    handleCodeChange,
    handleSendCode,
    handleDelete,
  } = useDeleteAccount();

  const errorText = error ? (
    <Text style={styles.error} accessibilityRole="alert">
      {error}
    </Text>
  ) : null;

  return (
    <SafeAreaView
      edges={["bottom", "left", "right"]}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={[styles.intro, { color: colors.text }]}>
          {DELETE_ACCOUNT_INTRO}
        </Text>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            What is deleted
          </Text>
          {DELETED_DATA_ITEMS.map((item) => (
            <Text key={item} style={[styles.body, { color: colors.text }]}>
              {`\u2022 ${item}`}
            </Text>
          ))}
        </View>

        <Text style={[styles.body, { color: colors.text }]}>
          {DELETE_ACCOUNT_REMINDERS_NOTE}
        </Text>

        <Text style={[styles.label, { color: colors.text }]}>
          {hasSentCode
            ? `Enter the 6-digit code we sent to ${address}`
            : `To confirm, we'll email a 6-digit code to ${address}`}
        </Text>
        {canChangeEmail ? (
          <Text style={[styles.note, { color: colors.text }]}>
            {DELETE_ACCOUNT_WRONG_EMAIL_NOTE}
          </Text>
        ) : null}

        {hasSentCode ? (
          <>
            <TextInput
              {...EMAIL_CODE_TEXT_INPUT_PROPS}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  color: colors.text,
                  borderColor: colors.text + "33",
                },
              ]}
              placeholderTextColor={colors.text + "66"}
              value={code}
              onChangeText={handleCodeChange}
              editable={!isBusy}
              accessibilityLabel={EMAIL_CODE_INPUT_PROPS.label}
            />
            {errorText}
            <Pressable
              style={({ pressed }) => [
                styles.resendButton,
                { opacity: pressed || !canSendCode ? 0.6 : 1 },
              ]}
              onPress={() => void handleSendCode()}
              disabled={!canSendCode}
              accessibilityRole="button"
            >
              <Text style={styles.resendText}>
                {secondsUntilResend > 0
                  ? `Resend code in ${secondsUntilResend}s`
                  : "Resend code"}
              </Text>
            </Pressable>
            <SupportContact />
            <ActionButton
              label="Delete my account"
              color={baseColors.red}
              isLoading={isDeleting}
              isDisabled={!canDelete}
              onPress={() => void handleDelete()}
            />
          </>
        ) : (
          <>
            {errorText}
            <ActionButton
              label="Email me a code"
              color={baseColors.blue}
              isLoading={isSending}
              isDisabled={!canSendCode}
              onPress={() => void handleSendCode()}
            />
            {error ? <SupportContact /> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default DeleteAccountForm;

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { padding: 24, paddingBottom: 48 },
  intro: { fontSize: 17, fontWeight: "600", lineHeight: 24, marginBottom: 20 },
  card: { borderRadius: 12, padding: 16, marginBottom: 20 },
  cardTitle: { fontSize: 15, fontWeight: "600", marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: "600", marginTop: 24, marginBottom: 8 },
  note: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  error: { marginTop: 6, color: baseColors.red, fontSize: 13 },
  resendButton: { paddingVertical: 12, alignSelf: "flex-start" },
  resendText: { color: baseColors.blue, fontSize: 15, fontWeight: "500" },
  button: {
    marginTop: 24,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
  },
  buttonText: {
    color: baseColors.white,
    fontSize: 16,
    fontWeight: "600",
  },
});
