import React, { useState } from "react";
import { StyleSheet, View } from "react-native";

import { toBirthDateParts } from "@repo/common";

import BottomSheet from "@src/components/BottomSheet";
import InlineMessage from "@src/components/form/InlineMessage";
import SheetAction from "@src/components/settings/SheetAction";
import { MONTHS } from "@src/constants/bodyPickers";
import type { FormMessage } from "@src/types/form";

type CheckBirthDateSheetProps = {
  /** The refused date. The sheet is open while there is one. */
  birthDate: string | null;
  onChangeDate: () => void;
  onDelete: () => void;
  isDeleting: boolean;
  message: FormMessage | null;
};

const formatBirthDate = (birthDate: string): string => {
  const { day, month, year } = toBirthDateParts(birthDate);
  return `${day} ${MONTHS[month - 1]} ${year}`;
};

/** The date may be a mistake, so it is checked before anything is deleted. */
const CheckBirthDateSheet: React.FC<CheckBirthDateSheetProps> = ({
  birthDate,
  onChangeDate,
  onDelete,
  isDeleting,
  message,
}) => {
  // Keeps the date in the title while the sheet closes.
  const [shownDate, setShownDate] = useState(birthDate);
  if (birthDate !== null && birthDate !== shownDate) setShownDate(birthDate);

  return (
    <BottomSheet
      isOpen={birthDate !== null}
      onClose={onChangeDate}
      isCloseDisabled={isDeleting}
      title={
        shownDate ? `Is ${formatBirthDate(shownDate)} right?` : "Is it right?"
      }
      description="You can’t use Cali AI with this birth date. If it’s right, we’ll delete your account. This can’t be undone."
    >
      {message ? (
        <View style={styles.message}>
          <InlineMessage message={message.text} tone={message.tone} />
        </View>
      ) : null}
      <View style={styles.actions}>
        <SheetAction
          icon="calendar-outline"
          label="Change the date"
          onPress={onChangeDate}
          isMain
          isDisabled={isDeleting}
        />
        <SheetAction
          icon="trash-outline"
          label={
            isDeleting
              ? "Deleting your account"
              : "It’s right, delete my account"
          }
          onPress={onDelete}
          isDisabled={isDeleting}
          isLoading={isDeleting}
        />
      </View>
    </BottomSheet>
  );
};

export default CheckBirthDateSheet;

const styles = StyleSheet.create({
  message: { marginTop: 14 },
  actions: { marginTop: 20, gap: 10 },
});
