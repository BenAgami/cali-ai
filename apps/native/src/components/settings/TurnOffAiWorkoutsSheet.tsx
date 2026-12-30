import React from "react";
import { StyleSheet, View } from "react-native";

import BottomSheet from "@src/components/BottomSheet";
import InlineMessage from "@src/components/form/InlineMessage";
import SheetAction from "@src/components/settings/SheetAction";
import type { FormMessage } from "@src/types/form";

type TurnOffAiWorkoutsSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isSaving: boolean;
  message: FormMessage | null;
};

const TurnOffAiWorkoutsSheet: React.FC<TurnOffAiWorkoutsSheetProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isSaving,
  message,
}) => (
  <BottomSheet
    isOpen={isOpen}
    onClose={onClose}
    isCloseDisabled={isSaving}
    title="Turn off AI workouts?"
    description="We stop sending your details to Anthropic. The workouts you already have stay."
  >
    {message ? (
      <View style={styles.message}>
        <InlineMessage message={message.text} tone={message.tone} />
      </View>
    ) : null}
    <View style={styles.actions}>
      <SheetAction
        icon="close-circle-outline"
        label={isSaving ? "Turning off" : "Turn off"}
        onPress={onConfirm}
        isMain
        isDisabled={isSaving}
        isLoading={isSaving}
      />
      <SheetAction
        icon="arrow-forward"
        label="Keep it on"
        onPress={onClose}
        isDisabled={isSaving}
      />
    </View>
  </BottomSheet>
);

export default TurnOffAiWorkoutsSheet;

const styles = StyleSheet.create({
  message: { marginTop: 14 },
  actions: { marginTop: 20, gap: 10 },
});
