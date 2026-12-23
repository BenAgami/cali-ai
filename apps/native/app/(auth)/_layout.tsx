import React from "react";
import { Stack } from "expo-router";

const AuthLayout: React.FC = () => {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="verify-email" options={{ gestureEnabled: false }} />
      <Stack.Screen
        name="delete-unverified-account"
        options={{ headerShown: true, title: "Delete account" }}
      />
    </Stack>
  );
};

export default AuthLayout;
