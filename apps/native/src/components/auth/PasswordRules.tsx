import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  isPasswordRuleMet,
  PASSWORD_RULES,
  type PasswordRule,
} from "@repo/common";

import { useTheme } from "@src/context/ThemeContext";
import { typography } from "@src/theme/tokens";

const RULE_LABELS: Record<PasswordRule, string> = {
  length: "8 or more",
  uppercase: "Capital",
  lowercase: "Lowercase",
  number: "Number",
  symbol: "Symbol",
};

/** Ticks off the rules of a new password while the user types it. */
const PasswordRules: React.FC<{ password: string }> = ({ password }) => {
  const { tokens } = useTheme();
  const rules = PASSWORD_RULES.map((rule) => ({
    rule,
    isMet: isPasswordRuleMet(rule, password),
  }));

  /** The line between two rules lights up once both are met. */
  const getLineColor = (left: number): string =>
    rules[left]?.isMet && rules[left + 1]?.isMet ? tokens.accent : tokens.line;

  return (
    <View style={styles.row}>
      {rules.map(({ rule, isMet }, index) => (
        <View
          key={rule}
          style={styles.rule}
          accessible
          accessibilityLabel={`${RULE_LABELS[rule]}, ${isMet ? "done" : "still needed"}`}
        >
          <View style={styles.track}>
            {index > 0 ? (
              <View
                style={[
                  styles.line,
                  styles.lineStart,
                  { backgroundColor: getLineColor(index - 1) },
                ]}
              />
            ) : null}
            {index < rules.length - 1 ? (
              <View
                style={[
                  styles.line,
                  styles.lineEnd,
                  { backgroundColor: getLineColor(index) },
                ]}
              />
            ) : null}
            <View
              style={[
                styles.circle,
                isMet
                  ? {
                      backgroundColor: tokens.accent,
                      borderColor: tokens.onAccent,
                    }
                  : {
                      backgroundColor: tokens.background,
                      borderColor: tokens.fieldBorder,
                    },
              ]}
            >
              {isMet ? (
                <Ionicons name="checkmark" size={12} color={tokens.onAccent} />
              ) : null}
            </View>
          </View>
          <Text
            style={[
              isMet ? typography.captionStrong : typography.caption,
              styles.label,
              { color: isMet ? tokens.text : tokens.textSecondary },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={1}
          >
            {RULE_LABELS[rule]}
          </Text>
        </View>
      ))}
    </View>
  );
};

export default PasswordRules;

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  rule: { flex: 1 },
  track: { height: 20, alignItems: "center", justifyContent: "center" },
  line: { position: "absolute", height: 2.5 },
  lineStart: { start: 0, end: "50%" },
  lineEnd: { start: "50%", end: 0 },
  circle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  /** "Lowercase" is wider than its column on small phones, so it may overlap. */
  label: { marginTop: 4, marginHorizontal: -8, textAlign: "center" },
});
