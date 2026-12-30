import React from "react";
import { StyleSheet, Text, View } from "react-native";

import TextLink from "@src/components/form/TextLink";
import { useTheme } from "@src/context/ThemeContext";
import { controlSize, typography } from "@src/theme/tokens";

type ResendCodeProps = {
  /** Zero when a new code can be sent. */
  secondsLeft: number;
  isDisabled: boolean;
  onResend: () => void;
};

const ResendCode: React.FC<ResendCodeProps> = ({
  secondsLeft,
  isDisabled,
  onResend,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.container}>
      {secondsLeft > 0 ? (
        <Text style={[typography.linkContext, { color: tokens.textSecondary }]}>
          {`Resend code in ${secondsLeft}s`}
        </Text>
      ) : (
        <TextLink
          label="Resend code"
          onPress={onResend}
          isDisabled={isDisabled}
        />
      )}
    </View>
  );
};

export default ResendCode;

const styles = StyleSheet.create({
  container: {
    minHeight: controlSize.touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
});
