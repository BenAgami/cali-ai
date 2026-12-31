import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { type Sex, SEXES } from "@repo/common";

import {
  CARD_GAP,
  CARD_LABEL_HEIGHT,
  placeCards,
  type Size,
} from "@src/components/aboutYou/figurePlacement";
import { useTheme } from "@src/context/ThemeContext";
import { radius, spacing, typography } from "@src/theme/tokens";

const CIRCLE_SIZE = 24;
const MAX_FONT_SCALE = 1.3;
const LABELS: Record<Sex, string> = { MALE: "Male", FEMALE: "Female" };

type SexCardsProps = {
  value: Sex | null;
  onChange: (sex: Sex) => void;
  stage: Size;
};

/** Two cards as one choice. The figures are drawn on top of them. */
const SexCards: React.FC<SexCardsProps> = ({ value, onChange, stage }) => {
  const { tokens } = useTheme();
  const { top, height } = placeCards(stage);

  return (
    <View
      style={[styles.cards, { top, height }]}
      accessibilityRole="radiogroup"
      accessibilityLabel="Male or female"
    >
      {SEXES.map((sex) => {
        const isSelected = sex === value;
        return (
          <Pressable
            key={sex}
            style={({ pressed }) => [
              styles.card,
              isSelected
                ? {
                    borderWidth: 2.5,
                    borderColor: tokens.accent,
                    backgroundColor: tokens.selectedChoiceCard,
                  }
                : {
                    borderWidth: 1.5,
                    borderColor: tokens.choiceCardBorder,
                    backgroundColor: tokens.choiceCard,
                  },
              pressed && styles.pressed,
            ]}
            onPress={() => onChange(sex)}
            accessibilityRole="radio"
            accessibilityLabel={LABELS[sex]}
            accessibilityState={{ checked: isSelected }}
          >
            <View style={styles.label}>
              <View
                style={[
                  styles.circle,
                  isSelected
                    ? { backgroundColor: tokens.accent }
                    : { borderWidth: 2, borderColor: tokens.choiceCircle },
                ]}
              >
                {isSelected ? (
                  <Ionicons
                    name="checkmark"
                    size={17}
                    color={tokens.onAccent}
                  />
                ) : null}
              </View>
              <Text
                style={[typography.rowTitle, { color: tokens.text }]}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {LABELS[sex]}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

export default SexCards;

const styles = StyleSheet.create({
  cards: {
    position: "absolute",
    left: spacing.screen,
    right: spacing.screen,
    flexDirection: "row",
    gap: CARD_GAP,
  },
  card: { flex: 1, borderRadius: radius.card, justifyContent: "flex-end" },
  pressed: { opacity: 0.8 },
  label: {
    height: CARD_LABEL_HEIGHT,
    paddingBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
