import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomSheet from "@src/components/BottomSheet";
import { THEME_CHOICES } from "@src/constants/themeChoices";
import { useTheme } from "@src/context/ThemeContext";
import { SETTINGS_MEDIA } from "@src/media/settingsMedia";
import { radius, themePreviews, typography } from "@src/theme/tokens";

const PREVIEW_HEIGHT = 178;
const ATHLETE_WIDTH = 150;

type AppearanceSheetProps = { isOpen: boolean; onClose: () => void };

const AppearanceSheet: React.FC<AppearanceSheetProps> = ({
  isOpen,
  onClose,
}) => {
  const { tokens, themeChoice, chooseTheme } = useTheme();
  const { source, aspectRatio } = SETTINGS_MEDIA.themePreviewAthlete;

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Appearance">
      <View
        style={styles.options}
        accessibilityRole="radiogroup"
        accessibilityLabel="Appearance"
      >
        {THEME_CHOICES.map(({ value, label }) => {
          const isSelected = value === themeChoice;

          return (
            <Pressable
              key={value}
              style={({ pressed }) => [
                styles.option,
                pressed && styles.pressed,
              ]}
              onPress={() => void chooseTheme(value)}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: isSelected }}
            >
              <View
                style={[
                  styles.preview,
                  { experimental_backgroundImage: themePreviews[value] },
                ]}
              >
                <Image
                  source={source}
                  fadeDuration={0}
                  style={[
                    styles.athlete,
                    { height: ATHLETE_WIDTH / aspectRatio },
                  ]}
                />
                <View
                  style={[
                    styles.ring,
                    isSelected
                      ? { borderWidth: 3, borderColor: tokens.selectedRing }
                      : { borderWidth: 1, borderColor: tokens.fieldBorder },
                  ]}
                />
                {isSelected ? (
                  <View
                    style={[styles.check, { backgroundColor: tokens.accent }]}
                  >
                    <Ionicons
                      name="checkmark"
                      size={15}
                      color={tokens.onAccent}
                    />
                  </View>
                ) : null}
              </View>
              <Text
                style={[
                  typography.previewLabel,
                  styles.label,
                  { color: tokens.text },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
};

export default AppearanceSheet;

const styles = StyleSheet.create({
  options: { flexDirection: "row", gap: 12, marginTop: 20 },
  option: { flex: 1 },
  preview: {
    height: PREVIEW_HEIGHT,
    borderRadius: radius.themePreview,
    overflow: "hidden",
  },
  athlete: {
    position: "absolute",
    top: 0,
    left: "50%",
    width: ATHLETE_WIDTH,
    marginLeft: -ATHLETE_WIDTH / 2,
  },
  ring: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.themePreview,
  },
  check: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { marginTop: 10, textAlign: "center" },
  pressed: { opacity: 0.8 },
});
