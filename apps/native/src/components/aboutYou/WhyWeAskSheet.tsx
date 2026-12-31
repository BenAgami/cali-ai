import React from "react";
import { StyleSheet, Text, View } from "react-native";

import BottomSheet from "@src/components/BottomSheet";
import Button from "@src/components/form/Button";
import {
  WHY_WE_ASK,
  WHY_WE_ASK_AI_NOTE,
} from "@src/constants/aboutYouMessages";
import { useTheme } from "@src/context/ThemeContext";
import { typography } from "@src/theme/tokens";

const GAP = 18;

type WhyWeAskSheetProps = { isOpen: boolean; onClose: () => void };

const WhyWeAskSheet: React.FC<WhyWeAskSheetProps> = ({ isOpen, onClose }) => {
  const { tokens } = useTheme();

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Why we ask">
      <View style={styles.content}>
        {WHY_WE_ASK.map(({ title, text }) => (
          <View key={title} style={styles.reason}>
            <Text
              style={[typography.rowTitle, { color: tokens.text }]}
              accessibilityRole="header"
            >
              {title}
            </Text>
            <Text
              style={[typography.sheetBody, { color: tokens.textSecondary }]}
            >
              {text}
            </Text>
          </View>
        ))}
        <Text
          style={[
            typography.message,
            styles.note,
            { color: tokens.textSecondary, borderColor: tokens.hairline },
          ]}
        >
          {WHY_WE_ASK_AI_NOTE}
        </Text>
        <Button label="Got it" onPress={onClose} />
      </View>
    </BottomSheet>
  );
};

export default WhyWeAskSheet;

const styles = StyleSheet.create({
  content: { marginTop: GAP, gap: GAP },
  reason: { gap: 2 },
  note: { paddingTop: GAP, borderTopWidth: 1 },
});
