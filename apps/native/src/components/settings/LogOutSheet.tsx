import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomSheet from "@src/components/BottomSheet";
import { useTheme } from "@src/context/ThemeContext";
import { useLogout } from "@src/hooks/useLogout";
import { controlSize, radius, typography } from "@src/theme/tokens";

type SheetActionProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  isMain?: boolean;
  isDisabled: boolean;
  isLoading?: boolean;
};

const SheetAction: React.FC<SheetActionProps> = ({
  icon,
  label,
  onPress,
  isMain = false,
  isDisabled,
  isLoading = false,
}) => {
  const { tokens } = useTheme();
  const color = isMain ? tokens.onText : tokens.text;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: isMain ? tokens.text : tokens.subtleFill },
        (pressed || isDisabled) && styles.dimmed,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
    >
      {isLoading ? (
        <ActivityIndicator size={22} color={color} />
      ) : (
        <Ionicons name={icon} size={22} color={color} />
      )}
      <Text style={[typography.rowTitle, styles.label, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
};

type LogOutSheetProps = { isOpen: boolean; onClose: () => void };

const LogOutSheet: React.FC<LogOutSheetProps> = ({ isOpen, onClose }) => {
  const { handleSignOut, isLoading } = useLogout();

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      isCloseDisabled={isLoading}
      title="Log out?"
      description="Workout reminders on this phone will stop."
    >
      <View style={styles.actions}>
        <SheetAction
          icon="log-out-outline"
          label={isLoading ? "Logging out" : "Log out"}
          onPress={() => void handleSignOut()}
          isMain
          isDisabled={isLoading}
          isLoading={isLoading}
        />
        <SheetAction
          icon="arrow-forward"
          label="Stay logged in"
          onPress={onClose}
          isDisabled={isLoading}
        />
      </View>
    </BottomSheet>
  );
};

export default LogOutSheet;

const styles = StyleSheet.create({
  actions: { marginTop: 20, gap: 10 },
  action: {
    minHeight: controlSize.sheetAction,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.button,
  },
  label: { flex: 1 },
  dimmed: { opacity: 0.8 },
});
