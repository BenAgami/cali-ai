import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";

import { hasCurrentAiConsent } from "@repo/common";

import InlineMessage from "@src/components/form/InlineMessage";
import TextLink from "@src/components/form/TextLink";
import PageLayout from "@src/components/PageLayout";
import AppearanceSheet from "@src/components/settings/AppearanceSheet";
import ChangePasswordSheet from "@src/components/settings/ChangePasswordSheet";
import LogOutSheet from "@src/components/settings/LogOutSheet";
import SettingsGroup from "@src/components/settings/SettingsGroup";
import SettingsRow from "@src/components/settings/SettingsRow";
import UnitsSheet from "@src/components/settings/UnitsSheet";
import { SUPPORT_EMAIL } from "@src/constants/support";
import { THEME_CHOICES } from "@src/constants/themeChoices";
import { HEIGHT_UNIT_OPTIONS, WEIGHT_UNIT_OPTIONS } from "@src/constants/units";
import { COUNTDOWN_OPTIONS } from "@src/constants/workoutSettings";
import { useTheme } from "@src/context/ThemeContext";
import { useUnits } from "@src/context/UnitsContext";
import { useWorkoutSettings } from "@src/context/WorkoutSettingsContext";
import { useProfile } from "@src/hooks/queries/useProfile";
import { useContactSupport } from "@src/hooks/useContactSupport";
import { controlSize, spacing, typography } from "@src/theme/tokens";
import {
  canShowPrivacyPolicy,
  openPrivacyPolicy,
} from "@src/utils/privacyPolicy";

type Sheet = "units" | "appearance" | "password" | "logout";

const labelOf = <Value extends string>(
  options: readonly { value: Value; label: string }[],
  value: Value,
): string => options.find((option) => option.value === value)?.label ?? value;

/** Everything but the route, so Settings can move out of the tabs. */
const SettingsScreen: React.FC = () => {
  const { tokens, themeChoice } = useTheme();
  const { heightUnit, weightUnit } = useUnits();
  const { voice, countdown } = useWorkoutSettings();
  const router = useRouter();
  const profile = useProfile();
  const { contactSupport, hasMailAppFailed } = useContactSupport();
  const [openSheet, setOpenSheet] = useState<Sheet | null>(null);
  const closeSheet = () => setOpenSheet(null);
  const user = profile.data;

  return (
    <>
      <PageLayout title="Settings">
        <SettingsGroup title="Training">
          <SettingsRow
            icon="videocam-outline"
            title="During a workout"
            detail={`Voice ${voice}, ${labelOf(COUNTDOWN_OPTIONS, countdown)} countdown`}
            onPress={() => router.push("/during-workout")}
          />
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
          <SettingsRow
            icon="shield-checkmark-outline"
            title="Your data"
            detail={
              user &&
              `AI workouts ${hasCurrentAiConsent(user.aiConsentVersion) ? "on" : "off"}`
            }
            onPress={() => router.push("/your-data")}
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
          {user?.hasPassword ? (
            <SettingsRow
              icon="key-outline"
              title="Change password"
              detail={user.email}
              onPress={() => setOpenSheet("password")}
            />
          ) : null}
          {!user && profile.isFetching ? (
            <View style={styles.loading}>
              <ActivityIndicator
                color={tokens.textSecondary}
                accessibilityLabel="Loading your account"
              />
            </View>
          ) : null}
          {!user && profile.isError && !profile.isFetching ? (
            <View style={styles.error}>
              <InlineMessage
                message="We couldn’t load your account. Check your connection and try again."
                tone="info"
              />
              <TextLink
                label="Try again"
                onPress={() => void profile.refetch()}
              />
            </View>
          ) : null}
          <SettingsRow
            icon="log-out-outline"
            title="Log out"
            onPress={() => setOpenSheet("logout")}
            isAction
          />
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
            <SettingsRow
              icon="options-outline"
              title="Body pickers"
              onPress={() => router.push("/dev-body-pickers")}
            />
          </SettingsGroup>
        ) : null}

        <View style={styles.about}>
          <Text style={[typography.legal, { color: tokens.textSecondary }]}>
            Version {Constants.expoConfig?.version}
          </Text>
          <Pressable
            style={styles.licences}
            onPress={() => router.push("/licences")}
            accessibilityRole="link"
          >
            <Text
              style={[
                typography.legal,
                styles.licencesText,
                { color: tokens.textSecondary },
              ]}
            >
              Licences
            </Text>
          </Pressable>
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
      {user ? (
        <ChangePasswordSheet
          isOpen={openSheet === "password"}
          onClose={closeSheet}
          email={user.email}
        />
      ) : null}
      <LogOutSheet isOpen={openSheet === "logout"} onClose={closeSheet} />
    </>
  );
};

export default SettingsScreen;

const styles = StyleSheet.create({
  loading: { minHeight: controlSize.rowWithDetail, justifyContent: "center" },
  error: { padding: spacing.md, alignItems: "center", gap: spacing.xs },
  about: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  licences: {
    minHeight: controlSize.touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  licencesText: { textDecorationLine: "underline" },
});
