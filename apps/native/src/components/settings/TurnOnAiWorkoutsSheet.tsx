import React from "react";
import { StyleSheet, View } from "react-native";

import BottomSheet from "@src/components/BottomSheet";
import Button from "@src/components/form/Button";
import InlineMessage from "@src/components/form/InlineMessage";
import { AI_CONSENT_BODY_TEXT } from "@src/constants/aiMessages";
import type { FormMessage } from "@src/types/form";

type TurnOnAiWorkoutsSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  onAgree: () => void;
  isSaving: boolean;
  message: FormMessage | null;
};

const TurnOnAiWorkoutsSheet: React.FC<TurnOnAiWorkoutsSheetProps> = ({
  isOpen,
  onClose,
  onAgree,
  isSaving,
  message,
}) => (
  <BottomSheet
    isOpen={isOpen}
    onClose={onClose}
    isCloseDisabled={isSaving}
    title="Turn on AI workouts?"
    description={AI_CONSENT_BODY_TEXT}
  >
    {message ? (
      <View style={styles.message}>
        <InlineMessage message={message.text} tone={message.tone} />
      </View>
    ) : null}
    <View style={styles.action}>
      <Button
        label="Agree and turn on"
        loadingLabel="Turning on"
        isLoading={isSaving}
        onPress={onAgree}
      />
    </View>
  </BottomSheet>
);

export default TurnOnAiWorkoutsSheet;

const styles = StyleSheet.create({
  message: { marginTop: 14 },
  action: { marginTop: 22 },
});
