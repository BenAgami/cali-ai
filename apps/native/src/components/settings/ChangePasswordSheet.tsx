import React from "react";
import { StyleSheet, View } from "react-native";

import BottomSheet from "@src/components/BottomSheet";
import Button from "@src/components/form/Button";
import InlineMessage from "@src/components/form/InlineMessage";
import { usePasswordResetRequest } from "@src/hooks/usePasswordReset";

type ChangePasswordSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  email: string;
};

const ChangePasswordSheet: React.FC<ChangePasswordSheetProps> = ({
  isOpen,
  onClose,
  email,
}) => {
  const { message, clearErrors, isBusy, handleRequestCode } =
    usePasswordResetRequest({ origin: "settings", onCodeSent: onClose });

  const close = () => {
    clearErrors();
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      isCloseDisabled={isBusy}
      title="Change your password"
      description={`We’ll email a code to ${email}. Enter it to choose a new password.`}
    >
      {message ? (
        <View style={styles.message}>
          <InlineMessage message={message.text} tone={message.tone} />
        </View>
      ) : null}
      <View style={styles.action}>
        <Button
          label="Email me a code"
          loadingLabel="Sending code"
          isLoading={isBusy}
          onPress={() => void handleRequestCode({ email })}
        />
      </View>
    </BottomSheet>
  );
};

export default ChangePasswordSheet;

const styles = StyleSheet.create({
  message: { marginTop: 14 },
  action: { marginTop: 22 },
});
