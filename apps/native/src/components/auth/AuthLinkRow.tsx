import React from "react";
import { StyleSheet, Text, View } from "react-native";

import TextLink from "@src/components/form/TextLink";
import { useTheme } from "@src/context/ThemeContext";
import { typography } from "@src/theme/tokens";

type AuthLinkRowProps = {
  text: string;
  linkLabel: string;
  onPressLink: () => void;
  isDisabled?: boolean;
};

/** A question with a link to another auth screen. */
const AuthLinkRow: React.FC<AuthLinkRowProps> = ({
  text,
  linkLabel,
  onPressLink,
  isDisabled,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.row}>
      <Text style={[typography.linkContext, { color: tokens.textSecondary }]}>
        {text}
      </Text>
      <TextLink
        label={linkLabel}
        onPress={onPressLink}
        isDisabled={isDisabled}
      />
    </View>
  );
};

export default AuthLinkRow;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
  },
});
