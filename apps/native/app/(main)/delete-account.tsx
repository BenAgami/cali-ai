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

import {
  DELETE_ACCOUNT_INTRO,
  DELETE_ACCOUNT_REMINDERS_NOTE,
  DELETED_DATA_ITEMS,
} from "@src/constants/accountDeletionMessages";
import { useTheme } from "@src/context/ThemeContext";
import { useDeleteAccount } from "@src/hooks/useDeleteAccount";
import { baseColors } from "@src/theme/colors";

const DeleteAccountScreen: React.FC = () => {
  const { colors } = useTheme();
  const {
    password,
    error,
    isDeleting,
    canDelete,
    handlePasswordChange,
    handleDelete,
  } = useDeleteAccount();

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
          Enter your password to confirm
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              color: colors.text,
              borderColor: colors.text + "33",
            },
          ]}
          value={password}
          onChangeText={handlePasswordChange}
          editable={!isDeleting}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          accessibilityLabel="Password"
        />
        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.deleteButton,
            { opacity: pressed || !canDelete ? 0.6 : 1 },
          ]}
          onPress={() => {
            void handleDelete();
          }}
          disabled={!canDelete}
          accessibilityRole="button"
          accessibilityLabel="Delete my account"
        >
          {isDeleting ? (
            <ActivityIndicator color={baseColors.white} />
          ) : (
            <Text style={styles.deleteButtonText}>Delete my account</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

export default DeleteAccountScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { padding: 24, paddingBottom: 48 },
  intro: { fontSize: 17, fontWeight: "600", lineHeight: 24, marginBottom: 20 },
  card: { borderRadius: 12, padding: 16, marginBottom: 20 },
  cardTitle: { fontSize: 15, fontWeight: "600", marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: "600", marginTop: 24, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  error: { marginTop: 6, color: baseColors.red, fontSize: 13 },
  deleteButton: {
    marginTop: 24,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    backgroundColor: baseColors.red,
  },
  deleteButtonText: {
    color: baseColors.white,
    fontSize: 16,
    fontWeight: "600",
  },
});
