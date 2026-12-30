import React from "react";
import { Stack } from "expo-router";

import SettingsScreen from "@src/components/settings/SettingsScreen";

const SettingsTab: React.FC = () => (
  <>
    <Stack.Screen options={{ headerShown: false }} />
    <SettingsScreen />
  </>
);

export default SettingsTab;
