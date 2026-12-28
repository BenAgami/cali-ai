import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";

import { AuthHeader } from "@repo/ui";

type AuthCardScreenProps = {
  title: string;
  body: string;
  error: string | null;
  children: React.ReactNode;
  footer: React.ReactNode;
};

/** The layout of the emailed-code screens: a form card below a short text. */
const AuthCardScreen: React.FC<AuthCardScreenProps> = ({
  title,
  body,
  error,
  children,
  footer,
}) => (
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
        <AuthHeader title={title} />
        <Text style={styles.body}>{body}</Text>

        <View style={styles.card}>
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          {children}
        </View>

        {footer}
      </ScrollView>
    </LinearGradient>
  </KeyboardAvoidingView>
);

export default AuthCardScreen;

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
});
