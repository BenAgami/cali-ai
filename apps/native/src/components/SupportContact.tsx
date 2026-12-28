import React from "react";
import { Linking, StyleSheet, Text } from "react-native";

import { SUPPORT_EMAIL } from "@src/constants/support";
import { useTheme } from "@src/context/ThemeContext";

/** Without a mail app this does nothing; the address can still be copied. */
const openMailApp = () => {
  Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {});
};

/** Stops a long press, which selects the text, from also counting as a tap. */
const ignoreLongPress = () => {};

const SupportContact: React.FC = () => {
  const { colors } = useTheme();

  return (
    <Text
      style={[styles.text, { color: colors.text }]}
      onPress={openMailApp}
      onLongPress={ignoreLongPress}
      accessibilityRole="link"
      selectable
    >
      Can&apos;t get the code? Write to{" "}
      <Text style={styles.address}>{SUPPORT_EMAIL}</Text>
    </Text>
  );
};

export default SupportContact;

const styles = StyleSheet.create({
  text: { marginTop: 24, fontSize: 14, lineHeight: 20 },
  address: { textDecorationLine: "underline" },
});
