import React from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { Redirect } from "expo-router";

import { useTheme } from "@src/context/ThemeContext";
import { useGoogleNonceCheck } from "@src/hooks/useGoogleNonceCheck";
import { baseColors } from "@src/theme/colors";

const DevGoogleNonceCheck: React.FC = () => {
  const { colors } = useTheme();
  const { isBusy, result, errorMessage, run } = useGoogleNonceCheck();

  if (!__DEV__) return <Redirect href="/" />;

  const rows = result
    ? [
        ["Nonce in token", result.nonceMatch],
        ["Sent nonce", result.sentNonce],
        ["Token nonce", result.tokenNonce ?? "-"],
        ["Token audience", result.audience],
        ["API status", String(result.status)],
        ["API error code", result.errorCode ?? "-"],
        ["API message", result.message ?? "-"],
      ]
    : [];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Pressable
        accessibilityRole="button"
        disabled={isBusy}
        style={[styles.button, isBusy && styles.disabled]}
        onPress={() => {
          void run();
        }}
      >
        <Text style={styles.buttonText}>Run Google nonce check</Text>
      </Pressable>

      {rows.map(([label, value]) => (
        <Text key={label} selectable style={{ color: colors.text }}>
          {label}: {value}
        </Text>
      ))}
      {errorMessage ? (
        <Text selectable style={{ color: colors.text }}>
          Error: {errorMessage}
        </Text>
      ) : null}
    </ScrollView>
  );
};

export default DevGoogleNonceCheck;

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: baseColors.blue,
  },
  buttonText: { color: baseColors.white },
  disabled: { opacity: 0.5 },
});
