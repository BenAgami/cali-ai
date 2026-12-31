import React from "react";
import { StyleSheet, Text, View } from "react-native";

import Button from "@src/components/form/Button";
import { useTheme } from "@src/context/ThemeContext";
import { spacing, typography } from "@src/theme/tokens";

type AiBirthDatePrerequisiteProps = { onContinue: () => void };

const AiBirthDatePrerequisite: React.FC<AiBirthDatePrerequisiteProps> = ({
  onContinue,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.container}>
      <Text
        style={[typography.sectionTitle, { color: tokens.text }]}
        accessibilityRole="header"
      >
        Add your birth date
      </Text>
      <Text style={[typography.sheetBody, { color: tokens.textSecondary }]}>
        AI workouts are fitted to your age. We send your age, never your birth
        date.
      </Text>
      <View style={styles.action}>
        <Button label="Continue" onPress={onContinue} />
      </View>
    </View>
  );
};

export default AiBirthDatePrerequisite;

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  action: { marginTop: spacing.xl },
});
