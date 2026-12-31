import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import PageLayout from "@src/components/PageLayout";
import SegmentedControl from "@src/components/SegmentedControl";
import CountdownPreview from "@src/components/settings/CountdownPreview";
import RestAlertHint from "@src/components/settings/RestAlertHint";
import {
  CAMERA_OPTIONS,
  COUNTDOWN_OPTIONS,
  type CountdownChoice,
  REST_END_OPTIONS,
  type RestEndChoice,
  VOICE_OPTIONS,
} from "@src/constants/workoutSettings";
import { useTheme } from "@src/context/ThemeContext";
import { useWorkoutSettings } from "@src/context/WorkoutSettingsContext";
import { useRestAlertBlocker } from "@src/hooks/useRestAlertBlocker";
import { useCountdownPreview } from "@src/hooks/useCountdownPreview";
import { typography } from "@src/theme/tokens";

type WorkoutSettingProps = {
  title: string;
  text?: string;
  children: React.ReactNode;
};

const WorkoutSetting: React.FC<WorkoutSettingProps> = ({
  title,
  text,
  children,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={styles.setting}>
      <Text
        style={[typography.rowTitle, { color: tokens.text }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {text !== undefined ? (
        <Text
          style={[
            typography.rowDetail,
            styles.text,
            { color: tokens.textSecondary },
          ]}
        >
          {text}
        </Text>
      ) : null}
      <View style={styles.control}>{children}</View>
    </View>
  );
};

const DuringWorkoutScreen: React.FC = () => {
  const router = useRouter();
  const settings = useWorkoutSettings();
  const isVoiceOn = settings.voice === "on";
  const preview = useCountdownPreview({
    countdownSecs: Number(settings.countdown),
    isVoiceOn,
  });

  const restAlert = useRestAlertBlocker(settings.restEnd);

  const chooseRestEnd = (restEnd: RestEndChoice) => {
    settings.chooseRestEnd(restEnd);
    if (restEnd !== "nothing") void restAlert.askForAccess();
  };

  const chooseCountdown = (countdown: CountdownChoice) => {
    preview.stop();
    settings.chooseCountdown(countdown);
  };

  return (
    <PageLayout title="During a workout" onBack={() => router.back()}>
      <CountdownPreview
        text={preview.text}
        isPlaying={preview.isPlaying}
        onStart={preview.start}
        onStop={preview.stop}
        isVoiceOn={isVoiceOn}
        camera={settings.startingCamera}
      />
      <WorkoutSetting
        title="Voice"
        text="Counts you in and tells you how to stand."
      >
        <SegmentedControl
          label="Voice"
          options={VOICE_OPTIONS}
          value={settings.voice}
          onChange={settings.chooseVoice}
        />
      </WorkoutSetting>
      <WorkoutSetting title="Countdown before filming">
        <SegmentedControl
          label="Countdown before filming"
          options={COUNTDOWN_OPTIONS}
          value={settings.countdown}
          onChange={chooseCountdown}
        />
      </WorkoutSetting>
      <WorkoutSetting title="Camera">
        <SegmentedControl
          label="Camera"
          options={CAMERA_OPTIONS}
          value={settings.startingCamera}
          onChange={settings.chooseStartingCamera}
        />
      </WorkoutSetting>
      <WorkoutSetting title="When rest ends">
        <SegmentedControl
          label="When rest ends"
          options={REST_END_OPTIONS}
          value={settings.restEnd}
          onChange={chooseRestEnd}
        />
        {settings.restEnd !== "nothing" && restAlert.blocker !== null ? (
          <RestAlertHint
            blocker={restAlert.blocker}
            onAskForAccess={() => void restAlert.askForAccess()}
          />
        ) : null}
      </WorkoutSetting>
    </PageLayout>
  );
};

export default DuringWorkoutScreen;

const styles = StyleSheet.create({
  setting: { marginTop: 15 },
  text: { marginTop: 1 },
  control: { marginTop: 9 },
});
