import React, { useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputSelectionChangeEvent,
  View,
} from "react-native";

import { EMAIL_CODE_LENGTH } from "@repo/common";

import FieldError from "@src/components/form/FieldError";
import { EMAIL_CODE_TEXT_INPUT_PROPS } from "@src/constants/emailCode";
import { useTheme } from "@src/context/ThemeContext";
import { controlSize, radius, typography } from "@src/theme/tokens";
import { toEmailCodeInput } from "@src/utils/toEmailCodeInput";

type CodeInputProps = {
  value: string;
  onChangeCode: (code: string) => void;
  error?: string;
  isDisabled?: boolean;
  shouldAutoFocus?: boolean;
};

/**
 * Hides the text of the input. React Native on Android treats fully transparent
 * as "no color set" and would draw the text in the default color.
 */
const INVISIBLE = "#00000001";

const SLOTS = Array.from({ length: EMAIL_CODE_LENGTH }, (_, index) => index);

/**
 * One invisible input lies over the slots. A separate input per digit would
 * break pasting and filling in the code from the keyboard.
 */
const CodeInput: React.FC<CodeInputProps> = ({
  value,
  onChangeCode,
  error,
  isDisabled = false,
  shouldAutoFocus = false,
}) => {
  const { currentTheme, tokens } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  /**
   * A tap on an earlier slot would move the hidden cursor there. A selected
   * range is left alone, so a pasted code can replace the typed digits.
   */
  const keepCursorAtEnd = ({ nativeEvent }: TextInputSelectionChangeEvent) => {
    const { start, end } = nativeEvent.selection;
    if (start === end && end < value.length) {
      inputRef.current?.setSelection(value.length, value.length);
    }
  };

  const getBorder = (index: number) => {
    if (error) return { borderWidth: 2, borderColor: tokens.error };
    if (isFocused && index === value.length) {
      return { borderWidth: 2, borderColor: tokens.fieldFocus };
    }
    return { borderWidth: 1, borderColor: tokens.fieldBorder };
  };

  return (
    <View>
      <View>
        <View
          style={styles.slots}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {SLOTS.map((index) => (
            <View
              key={index}
              style={[
                styles.slot,
                { backgroundColor: tokens.field },
                getBorder(index),
              ]}
            >
              <Text
                style={[typography.code, { color: tokens.text }]}
                maxFontSizeMultiplier={1.4}
              >
                {value[index] ?? ""}
              </Text>
            </View>
          ))}
        </View>
        <TextInput
          ref={inputRef}
          {...EMAIL_CODE_TEXT_INPUT_PROPS}
          placeholder=""
          style={styles.input}
          value={value}
          onChangeText={(text) => onChangeCode(toEmailCodeInput(text))}
          onSelectionChange={keepCursorAtEnd}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoFocus={shouldAutoFocus}
          editable={!isDisabled}
          caretHidden
          selectionColor={INVISIBLE}
          keyboardAppearance={currentTheme}
          accessibilityLabel={`${EMAIL_CODE_LENGTH}-digit code`}
          accessibilityHint={error}
        />
      </View>
      {error ? <FieldError message={error} /> : null}
    </View>
  );
};

export default CodeInput;

const styles = StyleSheet.create({
  /** Digits read left to right in every language. */
  slots: { flexDirection: "row", direction: "ltr", gap: 9 },
  slot: {
    flex: 1,
    height: controlSize.codeSlot,
    borderRadius: radius.codeSlot,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    ...StyleSheet.absoluteFill,
    padding: 0,
    color: INVISIBLE,
    backgroundColor: "transparent",
  },
});
