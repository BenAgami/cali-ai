import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import InlineMessage from "@src/components/form/InlineMessage";
import TextLink from "@src/components/form/TextLink";
import PageLayout from "@src/components/PageLayout";
import SegmentedControl, {
  type SegmentOption,
} from "@src/components/SegmentedControl";
import DataStep from "@src/components/settings/DataStep";
import TurnOffAiWorkoutsSheet from "@src/components/settings/TurnOffAiWorkoutsSheet";
import TurnOnAiWorkoutsSheet from "@src/components/settings/TurnOnAiWorkoutsSheet";
import { AI_DATA_SENT_TEXT } from "@src/constants/aiMessages";
import { useTheme } from "@src/context/ThemeContext";
import {
  type AiWorkoutsChoice,
  useAiWorkoutsSetting,
} from "@src/hooks/useAiWorkoutsSetting";
import { controlSize, radius, spacing, typography } from "@src/theme/tokens";
import {
  canShowPrivacyPolicy,
  openPrivacyPolicy,
} from "@src/utils/privacyPolicy";

const AI_WORKOUTS_OPTIONS: readonly SegmentOption<AiWorkoutsChoice>[] = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];

const YourDataScreen: React.FC = () => {
  const { tokens } = useTheme();
  const router = useRouter();
  const aiWorkouts = useAiWorkoutsSetting();
  const { choice } = aiWorkouts;

  return (
    <>
      <PageLayout title="Your data" onBack={() => router.back()}>
        <View style={styles.steps}>
          <DataStep
            icon="phone-portrait-outline"
            title="Stays on your phone"
            text="What the camera sees when you film a set. Your movement is tracked here, so no video is ever saved or sent."
            isHighlighted
            hasLine
          />
          <DataStep
            icon="person-outline"
            title="Saved in your account"
            text="Your profile, workouts and form results, plus the body points we track in each filmed set."
            hasLine={choice === "on"}
          />
          {choice === "on" ? (
            <DataStep
              icon="sparkles-outline"
              title="Sent to Anthropic"
              text={AI_DATA_SENT_TEXT}
            />
          ) : null}
          {choice === "off" ? (
            <DataStep
              icon="sparkles-outline"
              title="Nothing sent to Anthropic"
              text="Turn AI workouts on to get plans built around your level and goal."
            />
          ) : null}
        </View>

        <View style={[styles.card, { backgroundColor: tokens.card }]}>
          <Text
            style={[typography.rowTitle, { color: tokens.text }]}
            accessibilityRole="header"
          >
            AI workouts
          </Text>
          {choice !== null ? (
            <SegmentedControl
              label="AI workouts"
              options={AI_WORKOUTS_OPTIONS}
              value={choice}
              onChange={aiWorkouts.askToConfirm}
            />
          ) : null}
          {aiWorkouts.isLoading ? (
            <View style={styles.loading}>
              <ActivityIndicator
                color={tokens.textSecondary}
                accessibilityLabel="Loading AI workouts"
              />
            </View>
          ) : null}
          {aiWorkouts.hasLoadFailed ? (
            <View style={styles.error}>
              <InlineMessage
                message="We couldn’t check whether AI workouts are on. Check your connection and try again."
                tone="info"
              />
              <TextLink label="Try again" onPress={aiWorkouts.reload} />
            </View>
          ) : null}
        </View>

        {canShowPrivacyPolicy ? (
          <View style={styles.privacyPolicy}>
            <TextLink label="Privacy Policy" onPress={openPrivacyPolicy} />
          </View>
        ) : null}
      </PageLayout>

      <TurnOffAiWorkoutsSheet
        isOpen={aiWorkouts.pendingChoice === "off"}
        onClose={aiWorkouts.cancel}
        onConfirm={aiWorkouts.turnOff}
        isSaving={aiWorkouts.isSaving}
        message={aiWorkouts.turnOffMessage}
      />
      <TurnOnAiWorkoutsSheet
        isOpen={aiWorkouts.pendingChoice === "on"}
        onClose={aiWorkouts.cancel}
        onAgree={aiWorkouts.turnOn}
        isSaving={aiWorkouts.isSaving}
        message={aiWorkouts.turnOnMessage}
      />
    </>
  );
};

export default YourDataScreen;

const styles = StyleSheet.create({
  steps: { marginTop: spacing.screen },
  card: { padding: spacing.xl, borderRadius: radius.card, gap: 10 },
  loading: {
    minHeight: controlSize.segmentedControl,
    justifyContent: "center",
  },
  error: { alignItems: "center", gap: spacing.xs },
  privacyPolicy: { alignItems: "center", marginTop: spacing.lg },
});
