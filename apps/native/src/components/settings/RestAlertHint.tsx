import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@src/context/ThemeContext";
import type { RestAlertBlocker } from "@src/notifications/restAlert";
import { controlSize, typography } from "@src/theme/tokens";
import { openExactAlarmSettings } from "@src/utils/exactAlarms";

type Hint = {
  text: string;
  action: string;
  /** Null when the app itself can ask. */
  openSettings: (() => void) | null;
};

const NOTIFICATIONS_HINT = {
  text: "Notifications are off, so there is no alert while your phone is locked.",
  action: "Allow notifications",
};

const HINTS: Record<RestAlertBlocker, Hint> = {
  // An iPhone's settings have no switch for it until the app has asked.
  permission: { ...NOTIFICATIONS_HINT, openSettings: null },
  notifications: {
    ...NOTIFICATIONS_HINT,
    openSettings: () => void Linking.openSettings(),
  },
  channel: {
    text: "This alert is off in your phone's settings, so there is none while your phone is locked.",
    action: "Turn on in settings",
    openSettings: () => void Linking.openSettings(),
  },
  exactAlarms: {
    text: "While your phone is locked, the alert can come late.",
    action: "Allow alarms to be on time",
    openSettings: openExactAlarmSettings,
  },
};

type RestAlertHintProps = {
  blocker: RestAlertBlocker;
  onAskForAccess: () => void;
};

/** Says why the rest alert may fail, with a way to fix it. */
const RestAlertHint: React.FC<RestAlertHintProps> = ({
  blocker,
  onAskForAccess,
}) => {
  const { tokens } = useTheme();
  const { text, action, openSettings } = HINTS[blocker];

  return (
    <View style={styles.hint}>
      <Text style={[typography.rowDetail, { color: tokens.textSecondary }]}>
        {text}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        onPress={openSettings ?? onAskForAccess}
        accessibilityRole="button"
        accessibilityHint={
          openSettings !== null ? "Opens your phone's settings" : undefined
        }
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
