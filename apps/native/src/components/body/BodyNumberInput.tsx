import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  type BodyUnit,
  formatBodyValue,
  fromScaleValue,
  isOnBodyScale,
  nudgeBodyValue,
  parseBodyValue,
} from "@repo/common";

import { SPOKEN_UNITS } from "@src/constants/bodyPickers";
import { useTheme } from "@src/context/ThemeContext";
import { controlSize, radius, spacing, typography } from "@src/theme/tokens";

/** The number is large already. */
const MAX_FONT_SCALE = 1.2;
const MAX_LENGTH = 7;

type BodyNumberInputProps = {
  label: "Height" | "Weight";
  /** In centimeters or kilograms. */
  value: number;
  unit: BodyUnit;
  onChange: (value: number) => void;
  /** Whether what is typed so far isn't a height or weight yet. */
  onUnfinishedChange?: (isUnfinished: boolean) => void;
};

type Draft = { text: string; value: number };

const NumberInput: React.FC<BodyNumberInputProps> = ({
  label,
  value,
  unit,
  onChange,
  onUnfinishedChange,
}) => {
  const { tokens } = useTheme();
  /** What is being typed, and the value it goes with. Null while nothing is. */
  const [draft, setDraft] = useState<Draft | null>(null);
  const inputRef = useRef<TextInput>(null);

  // A value picked on the ruler or dial replaces what was typed before it.
  if (draft !== null && draft.value !== value) setDraft(null);

  // `selectTextOnFocus` selects again when the field gets narrower on Android,
  // so the second digit would replace the first.
  const startTyping = () => {
    const text = formatBodyValue(value, unit);
    setDraft({ text, value });
    inputRef.current?.setSelection(0, text.length);
  };

  const type = (text: string) => {
    const typed = parseBodyValue(text, unit);
    // A half-typed number, such as the 17 of 178, is usually off the scale.
    if (typed === null || !isOnBodyScale(typed, unit)) {
      setDraft({ text, value });
      onUnfinishedChange?.(true);
      return;
    }
    const next = fromScaleValue(typed, unit);
    setDraft({ text, value: next });
    onUnfinishedChange?.(false);
    onChange(next);
  };

  const finishTyping = () => {
    const typed = draft === null ? null : parseBodyValue(draft.text, unit);
    // Leaving the field without a change must not round the saved value.
    if (typed !== null && draft?.text !== formatBodyValue(value, unit)) {
      onChange(fromScaleValue(typed, unit));
    }
    setDraft(null);
    onUnfinishedChange?.(false);
  };

  const renderNudge = (direction: 1 | -1) => (
    <Pressable
      style={({ pressed }) => [
        styles.nudge,
        { backgroundColor: tokens.subtleFill },
        pressed && styles.pressed,
      ]}
      onPress={() => {
        setDraft(null);
        onChange(nudgeBodyValue(value, unit, direction));
      }}
      accessibilityRole="button"
      accessibilityLabel={`${direction === 1 ? "Increase" : "Decrease"} ${label.toLowerCase()}`}
    >
      <Ionicons
        name={direction === 1 ? "add" : "remove"}
        size={26}
        color={tokens.text}
      />
    </Pressable>
  );

  return (
    <View style={styles.container}>
      {renderNudge(-1)}
      <View style={styles.number}>
        <TextInput
          ref={inputRef}
          style={[typography.measurement, styles.input, { color: tokens.text }]}
          value={draft?.text ?? formatBodyValue(value, unit)}
          onFocus={startTyping}
          onChangeText={type}
          onBlur={finishTyping}
          keyboardType="decimal-pad"
          returnKeyType="done"
          maxLength={MAX_LENGTH}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          selectionColor={tokens.accent}
          accessibilityLabel={`${label} in ${SPOKEN_UNITS[unit]}`}
          accessibilityHint={
            unit === "ft" ? "Type 5.10 for 5 feet 10 inches" : undefined
          }
        />
        {unit === "ft" ? null : (
          <Text
            style={[
              typography.measurementUnit,
              { color: tokens.textSecondary },
            ]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {unit}
          </Text>
        )}
      </View>
      {renderNudge(1)}
    </View>
  );
};

/**
 * The chosen number, to type or to change with - and +. Starts over in the
 * other unit, so a half-typed number isn't read in the wrong one.
 */
const BodyNumberInput: React.FC<BodyNumberInputProps> = (props) => (
  <NumberInput key={props.unit} {...props} />
);

export default BodyNumberInput;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nudge: {
    width: controlSize.stepIcon,
    height: controlSize.stepIcon,
    borderRadius: radius.button,
    alignItems: "center",
    justifyContent: "center",
  },
  number: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: spacing.xs,
  },
  input: { minWidth: 60, padding: 0, textAlign: "center" },
  pressed: { opacity: 0.8 },
});
