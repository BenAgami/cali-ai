import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { useTheme } from "@src/context/ThemeContext";
import { controlSize, spacing, typography } from "@src/theme/tokens";

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap | "ruler";
  title: string;
  /** The current value, below the title. */
  detail?: string;
  onPress: () => void;
  /** Without an arrow, for a row that acts instead of opening something. */
  isAction?: boolean;
  isDanger?: boolean;
  /** For a row that leaves the app. */
  isLink?: boolean;
};

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  title,
  detail,
  onPress,
  isAction = false,
  isDanger = false,
  isLink = false,
}) => {
  const { tokens } = useTheme();
  const color = isDanger ? tokens.error : tokens.text;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        detail !== undefined && styles.rowWithDetail,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole={isLink ? "link" : "button"}
      accessibilityLabel={detail === undefined ? title : `${title}, ${detail}`}
    >
      {icon === "ruler" ? (
        <MaterialCommunityIcons name="ruler" size={22} color={color} />
      ) : (
        <Ionicons name={icon} size={22} color={color} />
      )}
      <View style={styles.text}>
        <Text style={[typography.rowTitle, { color }]}>{title}</Text>
        {detail !== undefined ? (
          <Text
            style={[
              typography.rowDetail,
              styles.detail,
              { color: tokens.textSecondary },
            ]}
          >
            {detail}
          </Text>
        ) : null}
      </View>
      {isAction ? null : (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={tokens.textSecondary}
        />
      )}
    </Pressable>
  );
};

export default SettingsRow;

const styles = StyleSheet.create({
  row: {
    minHeight: controlSize.row,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: spacing.xl,
  },
  rowWithDetail: { minHeight: controlSize.rowWithDetail },
  text: { flex: 1 },
  detail: { marginTop: 1 },
  pressed: { opacity: 0.8 },
});
