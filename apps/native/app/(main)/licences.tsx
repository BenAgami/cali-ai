import React from "react";
import { type ListRenderItem, Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import PageLayout from "@src/components/PageLayout";
import { useTheme } from "@src/context/ThemeContext";
import { controlSize, spacing, typography } from "@src/theme/tokens";
import { type Licence, LICENCES } from "@src/utils/licences";

const LicencesScreen: React.FC = () => {
  const { tokens } = useTheme();
  const router = useRouter();

  const renderLicence: ListRenderItem<Licence> = ({ item }) => (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: tokens.hairline },
        pressed && styles.pressed,
      ]}
      onPress={() =>
        router.push({ pathname: "/licence", params: { id: item.id } })
      }
      accessibilityRole="button"
    >
      <Text style={[typography.rowTitle, { color: tokens.text }]}>
        {item.name}
      </Text>
      <Text style={[typography.rowDetail, { color: tokens.textSecondary }]}>
        {item.licence}
      </Text>
    </Pressable>
  );

  return (
    <PageLayout
      title="Licences"
      onBack={() => router.back()}
      list={{
        data: LICENCES,
        renderItem: renderLicence,
        keyExtractor: ({ id }) => id,
      }}
    >
      <Text
        style={[
          typography.sheetBody,
          styles.intro,
          { color: tokens.textSecondary },
        ]}
      >
        Cali AI is built with the work of others.
      </Text>
    </PageLayout>
  );
};

export default LicencesScreen;

const styles = StyleSheet.create({
  intro: { marginTop: spacing.xs, marginBottom: spacing.sm },
  row: {
    minHeight: controlSize.row,
    justifyContent: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  pressed: { opacity: 0.8 },
});
