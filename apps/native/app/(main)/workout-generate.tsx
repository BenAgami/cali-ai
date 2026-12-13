import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AiDisclaimer from "@src/components/AiDisclaimer";
import AiPrerequisiteSteps from "@src/components/AiPrerequisiteSteps";
import { useTheme } from "@src/context/ThemeContext";
import { useWorkoutPlanGenerate } from "@src/hooks/useWorkoutPlanGenerate";
import {
  AI_GENERATING_TEXT,
  AI_GOAL_EXAMPLES,
} from "@src/constants/aiMessages";

const WorkoutPlanGenerateScreen: React.FC = () => {
  const { colors } = useTheme();
  const workoutPlanGenerate = useWorkoutPlanGenerate();

  const primaryButton = (
    text: string,
    onPress: () => void,
    isDisabled: boolean,
  ) => (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: isDisabled || pressed ? "#007AFF88" : "#007AFF" },
      ]}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
    >
      <Text style={styles.buttonText}>{text}</Text>
    </Pressable>
  );

  const renderBody = () => {
    if (workoutPlanGenerate.isLoading) {
      return (
        <ActivityIndicator
          size="large"
          color={colors.text}
          style={styles.loader}
        />
      );
    }

    if (workoutPlanGenerate.step !== "READY") {
      return <AiPrerequisiteSteps prerequisites={workoutPlanGenerate} />;
    }

    if (workoutPlanGenerate.preview) {
      return (
        <View>
          <AiDisclaimer />
          <Text style={[styles.previewName, { color: colors.text }]}>
            {workoutPlanGenerate.preview.name}
          </Text>
          {workoutPlanGenerate.preview.note !== null && (
            <View style={[styles.note, { backgroundColor: colors.surface }]}>
              <Text style={{ color: colors.text, fontSize: 14 }}>
                {workoutPlanGenerate.preview.note}
              </Text>
            </View>
          )}
          {workoutPlanGenerate.previewRows.map((row, index) => (
            <View
              key={`${workoutPlanGenerate.preview?.exercises[index]?.exerciseId}-${index}`}
              style={[styles.row, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontSize: 15 }}>{row}</Text>
            </View>
          ))}
          {primaryButton(
            "Save workout",
            workoutPlanGenerate.save,
            workoutPlanGenerate.isSaving || workoutPlanGenerate.isGenerating,
          )}
          <Pressable
            style={({ pressed }) => [
              styles.secondary,
              { borderColor: colors.text + "44", opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={workoutPlanGenerate.editInBuilder}
            disabled={
              workoutPlanGenerate.isSaving || workoutPlanGenerate.isGenerating
            }
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryText, { color: colors.text }]}>
              Edit in builder
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondary,
              { borderColor: colors.text + "44", opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={workoutPlanGenerate.regenerate}
            disabled={
              workoutPlanGenerate.isSaving || workoutPlanGenerate.isGenerating
            }
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryText, { color: colors.text }]}>
              Regenerate
            </Text>
          </Pressable>
          {workoutPlanGenerate.errorMessage && (
            <Text style={styles.error}>{workoutPlanGenerate.errorMessage}</Text>
          )}
        </View>
      );
    }

    return (
      <View>
        <Text style={[styles.heading, { color: colors.text }]}>
          What do you want to work on?
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              color: colors.text,
              borderColor: colors.text + "33",
            },
          ]}
          value={workoutPlanGenerate.goalText}
          onChangeText={workoutPlanGenerate.setGoalText}
          editable={!workoutPlanGenerate.isGenerating}
          multiline
          maxLength={500}
          placeholder="e.g. Get stronger at pull-ups with 30-minute sessions"
          placeholderTextColor={colors.text + "66"}
        />
        <View style={styles.chips}>
          {AI_GOAL_EXAMPLES.map((example) => (
            <Pressable
              key={example}
              style={[
                styles.chip,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.text + "33",
                },
              ]}
              onPress={() => workoutPlanGenerate.selectExample(example)}
              disabled={workoutPlanGenerate.isGenerating}
              accessibilityRole="button"
            >
              <Text style={{ color: colors.text, fontSize: 13 }}>
                {example}
              </Text>
            </Pressable>
          ))}
        </View>
        {workoutPlanGenerate.isGenerating ? (
          <View style={styles.generating}>
            <ActivityIndicator color={colors.text} />
            <Text style={{ color: colors.text, marginTop: 8 }}>
              {AI_GENERATING_TEXT}
            </Text>
          </View>
        ) : (
          primaryButton(
            "Generate",
            workoutPlanGenerate.generate,
            !workoutPlanGenerate.canGenerate,
          )
        )}
        {workoutPlanGenerate.errorMessage && (
          <Text style={styles.error}>{workoutPlanGenerate.errorMessage}</Text>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={["bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {renderBody()}
      </ScrollView>
    </SafeAreaView>
  );
};

export default WorkoutPlanGenerateScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { padding: 20, paddingBottom: 48 },
  loader: { marginTop: 60 },
  heading: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    minHeight: 100,
    textAlignVertical: "top",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  chip: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  button: {
    marginTop: 24,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  secondary: {
    marginTop: 12,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  secondaryText: { fontSize: 16, fontWeight: "600" },
  generating: { alignItems: "center", marginTop: 24 },
  error: { color: "#E57373", fontSize: 14, marginTop: 12 },
  previewName: { fontSize: 22, fontWeight: "700", marginTop: 16 },
  note: { borderRadius: 10, padding: 12, marginTop: 12 },
  row: { borderRadius: 10, padding: 12, marginTop: 8 },
});
