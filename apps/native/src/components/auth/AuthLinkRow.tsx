import React from "react";
import { StyleSheet, Text, View } from "react-native";

import TextLink from "@src/components/form/TextLink";
import { useTheme } from "@src/context/ThemeContext";
import { typography } from "@src/theme/tokens";

type AuthLinkRowProps = {
  text: string;
  linkLabel: string;
  onPressLink: () => void;
};

/** A question with a link to another auth screen. */
const AuthLinkRow: React.FC<AuthLinkRowProps> = ({
  text,
  linkLabel,
  onPressLink,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.row}>
      <Text style={[typography.linkContext, { color: tokens.textSecondary }]}>
        {text}
      </Text>
      <TextLink label={linkLabel} onPress={onPressLink} />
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
