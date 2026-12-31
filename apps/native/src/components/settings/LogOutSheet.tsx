import React from "react";
import { StyleSheet, View } from "react-native";

import BottomSheet from "@src/components/BottomSheet";
import SheetAction from "@src/components/settings/SheetAction";
import { useLogout } from "@src/hooks/useLogout";

type LogOutSheetProps = { isOpen: boolean; onClose: () => void };

const LogOutSheet: React.FC<LogOutSheetProps> = ({ isOpen, onClose }) => {
  const { handleSignOut, isLoading } = useLogout();

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      isCloseDisabled={isLoading}
      title="Log out?"
      description="Workout reminders on this phone will stop."
    >
      <View style={styles.actions}>
        <SheetAction
          icon="log-out-outline"
          label={isLoading ? "Logging out" : "Log out"}
          onPress={() => void handleSignOut()}
          isMain
          isDisabled={isLoading}
          isLoading={isLoading}
        />
        <SheetAction
          icon="arrow-forward"
          label="Stay logged in"
          onPress={onClose}
          isDisabled={isLoading}
        />
      </View>
    </BottomSheet>
  );
};

export default LogOutSheet;

const styles = StyleSheet.create({
  actions: { marginTop: 20, gap: 10 },
});
