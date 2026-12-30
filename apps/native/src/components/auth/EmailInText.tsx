import React from "react";
import { Text } from "react-native";

import { useTheme } from "@src/context/ThemeContext";
import { typography } from "@src/theme/tokens";

/** Makes the address stand out inside a subtitle. */
const EmailInText: React.FC<{ email: string }> = ({ email }) => {
  const { tokens } = useTheme();
  return (
    <Text style={[typography.bodyStrong, { color: tokens.text }]}>{email}</Text>
  );
};

export default EmailInText;
