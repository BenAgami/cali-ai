import React from "react";
import { Redirect, Stack } from "expo-router";

import SignedOutRedirect from "@src/components/SignedOutRedirect";
import { useAuth } from "@src/context/AuthContext";

/** What a signed-in user is asked before using the app. */
const SetupLayout: React.FC = () => {
  const { token, isEmailVerified, isLoading } = useAuth();

  if (isLoading) return null;
  if (!token) return <SignedOutRedirect />;
  if (!isEmailVerified) return <Redirect href="/(auth)/verify-email" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="about-you" options={{ gestureEnabled: false }} />
    </Stack>
  );
};

export default SetupLayout;
