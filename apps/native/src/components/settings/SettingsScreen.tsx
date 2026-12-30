import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";

import PageLayout from "@src/components/PageLayout";
import AppearanceSheet from "@src/components/settings/AppearanceSheet";
import SettingsGroup from "@src/components/settings/SettingsGroup";
import SettingsRow from "@src/components/settings/SettingsRow";
import UnitsSheet from "@src/components/settings/UnitsSheet";
import { SUPPORT_EMAIL } from "@src/constants/support";
import { THEME_CHOICES } from "@src/constants/themeChoices";
import { HEIGHT_UNIT_OPTIONS, WEIGHT_UNIT_OPTIONS } from "@src/constants/units";
import { useTheme } from "@src/context/ThemeContext";
import { useUnits } from "@src/context/UnitsContext";
import { useProfile } from "@src/hooks/queries/useProfile";
import { useContactSupport } from "@src/hooks/useContactSupport";
import { spacing, typography } from "@src/theme/tokens";
import {
  canShowPrivacyPolicy,
  openPrivacyPolicy,
} from "@src/utils/privacyPolicy";

type Sheet = "units" | "appearance";

const labelOf = <Value extends string>(
  options: readonly { value: Value; label: string }[],
  value: Value,
): string => options.find((option) => option.value === value)?.label ?? value;

/** Everything but the route, so Settings can move out of the tabs. */
const SettingsScreen: React.FC = () => {
  const { tokens, themeChoice } = useTheme();
  const { heightUnit, weightUnit } = useUnits();
  const router = useRouter();
  const { data: user } = useProfile();
  const { contactSupport, hasMailAppFailed } = useContactSupport();
  const [openSheet, setOpenSheet] = useState<Sheet | null>(null);
  const closeSheet = () => setOpenSheet(null);

  return (
    <>
      <PageLayout title="Settings">
        <SettingsGroup title="Training">
          <SettingsRow
            icon="ruler"
            title="Units"
            detail={`${labelOf(HEIGHT_UNIT_OPTIONS, heightUnit)}, ${labelOf(WEIGHT_UNIT_OPTIONS, weightUnit)}`}
            onPress={() => setOpenSheet("units")}
          />
        </SettingsGroup>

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

      <UnitsSheet
        isOpen={openSheet === "units"}
        onClose={closeSheet}
        bodyMetric={user?.bodyMetric}
      />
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
