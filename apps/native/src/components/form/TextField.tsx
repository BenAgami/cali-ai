import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import FieldError from "@src/components/form/FieldError";
import { useTheme } from "@src/context/ThemeContext";
import {
  controlSize,
  INVISIBLE_TEXT,
  radius,
  spacing,
  typography,
} from "@src/theme/tokens";

export type TextFieldProps = Omit<
  TextInputProps,
  "style" | "secureTextEntry" | "placeholderTextColor"
> & {
  label: string;
  error?: string;
  /** Hides the text and adds a button that shows it. */
  isPassword?: boolean;
  /** The rest of a suggested value, shown after the typed text. */
  completion?: string;
  onAcceptCompletion?: () => void;
  /** Keeps the text left to right on a right-to-left phone. */
  isLeftToRight?: boolean;
  ref?: React.Ref<TextInput>;
};

/** Without these, the phone would correct a password while it is shown. */
const PASSWORD_TEXT_INPUT_PROPS = {
  autoCapitalize: "none",
  autoCorrect: false,
  spellCheck: false,
} as const satisfies TextInputProps;

/** Longer text scrolls inside the input, so the completion wouldn't line up. */
const COMPLETION_MAX_TYPED_LENGTH = 30;

const TextField: React.FC<TextFieldProps> = ({
  label,
  error,
  isPassword = false,
  completion = "",
  onAcceptCompletion,
  isLeftToRight = false,
  onFocus,
  onBlur,
  ...inputProps
}) => {
  const { currentTheme, tokens } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isTextShown, setIsTextShown] = useState(false);

  const typedText = inputProps.value ?? "";
  const isCompletionVisible =
    completion !== "" && typedText.length <= COMPLETION_MAX_TYPED_LENGTH;

  const restingBorder = error ? tokens.error : tokens.fieldBorder;

  return (
    <View>
      <Text style={[typography.label, { color: tokens.text }]}>{label}</Text>
      <View
        style={[
          styles.field,
          { backgroundColor: tokens.field },
          isFocused && { boxShadow: tokens.fieldFocusGlow },
        ]}
      >
        <View style={[styles.inputArea, isLeftToRight && styles.leftToRight]}>
          {isCompletionVisible ? (
            <View
              style={styles.completion}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text
                style={[typography.input, { color: tokens.textPlaceholder }]}
                numberOfLines={1}
              >
                <Text style={styles.invisible}>{typedText}</Text>
                {completion}
              </Text>
            </View>
          ) : null}
          <TextInput
            accessibilityLabel={label}
            accessibilityHint={error}
            keyboardAppearance={currentTheme}
            selectionColor={tokens.accent}
            {...(isPassword && PASSWORD_TEXT_INPUT_PROPS)}
            {...inputProps}
            style={[typography.input, styles.input, { color: tokens.text }]}
            placeholderTextColor={tokens.textPlaceholder}
            secureTextEntry={isPassword && !isTextShown}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
          />
        </View>
        {completion && onAcceptCompletion ? (
          <Pressable
            style={styles.action}
            onPress={onAcceptCompletion}
            accessibilityRole="button"
            accessibilityLabel={`Fill in ${typedText}${completion}`}
          >
            <Text style={[typography.fieldAction, { color: tokens.text }]}>
              Fill
            </Text>
          </Pressable>
        ) : null}
        {isPassword ? (
          <Pressable
            style={styles.action}
            onPress={() => setIsTextShown((isShown) => !isShown)}
            accessibilityRole="button"
            accessibilityLabel={isTextShown ? "Hide password" : "Show password"}
          >
            <Text style={[typography.fieldAction, { color: tokens.text }]}>
              {isTextShown ? "Hide" : "Show"}
            </Text>
          </Pressable>
        ) : null}
        {/* Drawn on top, so a thicker border on focus doesn't move the text. */}
        <View
          pointerEvents="none"
          style={[
            styles.border,
            {
              borderWidth: isFocused ? 2 : 1,
              borderColor: isFocused ? tokens.fieldFocus : restingBorder,
            },
          ]}
        />
      </View>
      {error ? <FieldError message={error} /> : null}
    </View>
  );
};

export default TextField;

const styles = StyleSheet.create({
  field: {
    minHeight: controlSize.field,
    marginTop: spacing.xs,
    borderRadius: radius.field,
    flexDirection: "row",
    alignItems: "center",
  },
  inputArea: { flex: 1 },
  leftToRight: { direction: "ltr" },
  completion: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    paddingStart: spacing.xl,
  },
  invisible: { color: INVISIBLE_TEXT },
  input: {
    minHeight: controlSize.field,
    paddingHorizontal: spacing.xl,
    paddingVertical: 0,
  },
  action: {
    minHeight: controlSize.touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    marginRight: 4,
  },
  border: { ...StyleSheet.absoluteFill, borderRadius: radius.field },
});
