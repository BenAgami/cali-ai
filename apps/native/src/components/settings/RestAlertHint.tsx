import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@src/context/ThemeContext";
import type { RestAlertBlocker } from "@src/notifications/restAlert";
import { controlSize, typography } from "@src/theme/tokens";
import { openExactAlarmSettings } from "@src/utils/exactAlarms";

const HINTS: Record<
  RestAlertBlocker,
  { text: string; action: string; onPress: () => void }
> = {
  notifications: {
    text: "Notifications are off, so there is no alert while your phone is locked.",
    action: "Allow notifications",
    onPress: () => void Linking.openSettings(),
  },
  channel: {
    text: "This alert is off in your phone's settings, so there is none while your phone is locked.",
    action: "Turn on in settings",
    onPress: () => void Linking.openSettings(),
  },
  exactAlarms: {
    text: "While your phone is locked, the alert can come late.",
    action: "Allow alarms to be on time",
    onPress: openExactAlarmSettings,
  },
};

/** Says why the rest alert may fail, with a way to fix it. */
const RestAlertHint: React.FC<{ blocker: RestAlertBlocker }> = ({
  blocker,
}) => {
  const { tokens } = useTheme();
  const { text, action, onPress } = HINTS[blocker];

  return (
    <View style={styles.hint}>
      <Text style={[typography.rowDetail, { color: tokens.textSecondary }]}>
        {text}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityHint="Opens your phone's settings"
      >
        <Text
          style={[typography.segment, styles.label, { color: tokens.text }]}
        >
          {action}
        </Text>
      </Pressable>
    </View>
  );
};

export default RestAlertHint;

const styles = StyleSheet.create({
  hint: { marginTop: 9 },
  action: {
    minHeight: controlSize.touchTarget,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  label: { textDecorationLine: "underline" },
  pressed: { opacity: 0.8 },
});
