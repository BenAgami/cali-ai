import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "@src/context/ThemeContext";
import { radius, typography } from "@src/theme/tokens";

type SettingsGroupProps = {
  title: string;
  /** Each child is a row. Empty ones get no line. */
  children: React.ReactNode;
};

const SettingsGroup: React.FC<SettingsGroupProps> = ({ title, children }) => {
  const { tokens } = useTheme();

  return (
    <View>
      <Text
        style={[typography.sectionTitle, styles.title, { color: tokens.text }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      <View style={[styles.card, { backgroundColor: tokens.card }]}>
        {React.Children.toArray(children).map((row, index) => (
          <View
            key={index}
            style={
              index > 0 && [styles.divided, { borderTopColor: tokens.hairline }]
            }
          >
            {row}
          </View>
        ))}
      </View>
    </View>
  );
};

export default SettingsGroup;

const styles = StyleSheet.create({
  /** The padding is where Android draws a "g" when system text is largest. */
  title: { marginTop: 26, paddingBottom: 6, marginBottom: 4 },
  card: { borderRadius: radius.card, overflow: "hidden" },
  divided: { borderTopWidth: 1 },
});
