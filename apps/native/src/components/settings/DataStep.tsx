import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { controlSize, typography } from "@src/theme/tokens";

type DataStepProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  isHighlighted?: boolean;
  /** Data also goes on to the step below. */
  hasLine?: boolean;
};

/** One of the places where data is, on Your data. */
const DataStep: React.FC<DataStepProps> = ({
  icon,
  title,
  text,
  isHighlighted = false,
  hasLine = false,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.step}>
      <View
        style={styles.rail}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[
            styles.icon,
            { backgroundColor: isHighlighted ? tokens.accent : tokens.card },
          ]}
        >
          <Ionicons
            name={icon}
            size={24}
            color={isHighlighted ? tokens.onAccent : tokens.text}
          />
        </View>
        {hasLine ? (
          <View
            style={[styles.line, { backgroundColor: tokens.fieldBorder }]}
          />
        ) : null}
      </View>
      <View style={styles.text}>
        <Text
          style={[typography.stepTitle, { color: tokens.text }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <Text
          style={[
            typography.sheetBody,
            styles.body,
            { color: tokens.textSecondary },
          ]}
        >
          {text}
        </Text>
      </View>
    </View>
  );
};

export default DataStep;

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: 16 },
  rail: { width: controlSize.stepIcon, alignItems: "center" },
  icon: {
    width: controlSize.stepIcon,
    height: controlSize.stepIcon,
    borderRadius: controlSize.stepIcon / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  line: { flex: 1, width: 2 },
  text: { flex: 1, paddingBottom: 28 },
  body: { marginTop: 4 },
});
