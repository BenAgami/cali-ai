import React from "react";
import { StyleSheet, Text } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import PageLayout from "@src/components/PageLayout";
import { useTheme } from "@src/context/ThemeContext";
import { spacing, typography } from "@src/theme/tokens";
import { getLicence } from "@src/utils/licences";

const LicenceScreen: React.FC = () => {
  const { tokens } = useTheme();
  const router = useRouter();
  const { id = "" } = useLocalSearchParams<{ id?: string }>();
  const licence = getLicence(id);
  if (!licence) return <Redirect href="/licences" />;

  return (
    <PageLayout title={licence.name} onBack={() => router.back()}>
      <Text
        style={[
          typography.sheetBody,
          styles.kind,
          { color: tokens.textSecondary },
        ]}
      >
        {licence.isStandardText
          ? `${licence.licence}. The package doesn’t include the text, so this is the standard one.`
          : licence.licence}
      </Text>
      <Text
        style={[typography.legal, styles.text, { color: tokens.text }]}
        selectable
      >
        {licence.text}
      </Text>
    </PageLayout>
  );
};

export default LicenceScreen;

const styles = StyleSheet.create({
  kind: { marginTop: spacing.xs },
  text: { marginTop: spacing.xl },
});
