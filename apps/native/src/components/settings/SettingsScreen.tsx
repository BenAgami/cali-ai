import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";

import PageLayout from "@src/components/PageLayout";
import AppearanceSheet from "@src/components/settings/AppearanceSheet";
import SettingsGroup from "@src/components/settings/SettingsGroup";
import SettingsRow from "@src/components/settings/SettingsRow";
import { SUPPORT_EMAIL } from "@src/constants/support";
import { THEME_CHOICES } from "@src/constants/themeChoices";
import { useTheme } from "@src/context/ThemeContext";
import { useContactSupport } from "@src/hooks/useContactSupport";
import { spacing, typography } from "@src/theme/tokens";
import {
  canShowPrivacyPolicy,
  openPrivacyPolicy,
} from "@src/utils/privacyPolicy";

type Sheet = "appearance";

const labelOf = <Value extends string>(
  options: readonly { value: Value; label: string }[],
  value: Value,
): string => options.find((option) => option.value === value)?.label ?? value;

/** Everything but the route, so Settings can move out of the tabs. */
const SettingsScreen: React.FC = () => {
  const { tokens, themeChoice } = useTheme();
  const router = useRouter();
  const { contactSupport, hasMailAppFailed } = useContactSupport();
  const [openSheet, setOpenSheet] = useState<Sheet | null>(null);
  const closeSheet = () => setOpenSheet(null);

  return (
    <>
      <PageLayout title="Settings">
        <SettingsGroup title="App">
          <SettingsRow
            icon="contrast-outline"
            title="Appearance"
            detail={labelOf(THEME_CHOICES, themeChoice)}
            onPress={() => setOpenSheet("appearance")}
          />
        </SettingsGroup>

        <SettingsGroup title="Help">
          <SettingsRow
            icon="mail-outline"
            title="Contact support"
            detail={
              hasMailAppFailed ? `Email us at ${SUPPORT_EMAIL}` : undefined
            }
            onPress={contactSupport}
            isLink
          />
          {canShowPrivacyPolicy ? (
            <SettingsRow
              icon="document-text-outline"
              title="Privacy Policy"
              onPress={openPrivacyPolicy}
              isLink
            />
          ) : null}
        </SettingsGroup>

        <SettingsGroup title="Account">
          <SettingsRow
            icon="trash-outline"
            title="Delete account"
            onPress={() => router.push("/delete-account")}
            isAction
            isDanger
          />
        </SettingsGroup>

        {__DEV__ ? (
          <SettingsGroup title="Developer">
            <SettingsRow
              icon="pulse-outline"
              title="Pipeline check"
              onPress={() => router.push("/dev-pipeline-check")}
            />
            <SettingsRow
              icon="body-outline"
              title="BlazePose check"
              onPress={() => router.push("/dev-blazepose-check")}
            />
          </SettingsGroup>
        ) : null}

        <View style={styles.about}>
          <Text style={[typography.legal, { color: tokens.textSecondary }]}>
            Version {Constants.expoConfig?.version}
          </Text>
        </View>
      </PageLayout>

      <AppearanceSheet
        isOpen={openSheet === "appearance"}
        onClose={closeSheet}
      />
    </>
  );
};

export default SettingsScreen;

const styles = StyleSheet.create({
  about: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
});
