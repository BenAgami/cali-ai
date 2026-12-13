import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import BodyMetricsForm from "@src/components/BodyMetricsForm";
import { useTheme } from "@src/context/ThemeContext";
import type { BodyMetricsFormState } from "@src/hooks/useBodyMetricsForm";

interface AiBodyMetricsPrerequisiteProps {
  form: BodyMetricsFormState;
  onSave: () => void;
  isSaving: boolean;
  error: string | null;
}

const AiBodyMetricsPrerequisite: React.FC<AiBodyMetricsPrerequisiteProps> = ({
  form,
  onSave,
  isSaving,
  error,
}) => {
  const { colors } = useTheme();

  return (
    <View>
      <Text style={[styles.heading, { color: colors.text }]}>
        Add your height and weight
      </Text>
      <BodyMetricsForm form={form} />
      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: isSaving || pressed ? "#007AFF88" : "#007AFF" },
        ]}
        onPress={onSave}
        disabled={isSaving}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>Save</Text>
      </Pressable>
    </View>
  );
};

export default AiBodyMetricsPrerequisite;

const styles = StyleSheet.create({
  heading: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  button: {
    marginTop: 24,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  error: { color: "#E57373", fontSize: 14, marginTop: 12 },
});
