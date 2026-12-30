import React from "react";
import { StyleSheet, View } from "react-native";

import BottomSheet from "@src/components/BottomSheet";
import Button from "@src/components/form/Button";
import InlineMessage from "@src/components/form/InlineMessage";
import TextLink from "@src/components/form/TextLink";
import { usePasswordResetRequest } from "@src/hooks/usePasswordReset";
import { spacing } from "@src/theme/tokens";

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
  const {
    message,
    clearErrors,
    isBusy,
    handleRequestCode,
    handleUseExistingCode,
  } = usePasswordResetRequest({ origin: "settings", onNextStep: onClose });

  const close = () => {
    clearErrors();
    onClose();
  };

  const enterExistingCode = () => {
    clearErrors();
    handleUseExistingCode({ email });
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
      <View style={styles.link}>
        <TextLink
          label="I already have a code"
          onPress={enterExistingCode}
          isDisabled={isBusy}
        />
      </View>
    </BottomSheet>
  );
};

export default ChangePasswordSheet;

const styles = StyleSheet.create({
  message: { marginTop: 14 },
  action: { marginTop: 22 },
  link: { alignItems: "center", marginTop: spacing.xs },
});
