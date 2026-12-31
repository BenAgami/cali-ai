import React from "react";
import { Redirect, Stack, usePathname, useSegments } from "expo-router";

import AnalysisToast from "@src/components/formAnalysis/AnalysisToast";
import SignedOutRedirect from "@src/components/SignedOutRedirect";
import { AnalysisTrackerProvider } from "@src/context/AnalysisTrackerContext";
import { useAuth } from "@src/context/AuthContext";
import { useProfile } from "@src/hooks/queries/useProfile";

const MainLayout: React.FC = () => {
  const { token, isEmailVerified, isLoading } = useAuth();
  const { data: profile } = useProfile();
  const segments: string[] = useSegments();
  const pathname = usePathname();
  // Without a profile, such as with no connection, the app stays open. On the
  // tabs only, so a profile that loads late can't interrupt a workout.
  const shouldAskAboutYou =
    profile?.birthDate === null && segments.includes("(tabs)");

  if (isLoading) return null;
  if (!token) return <SignedOutRedirect />;
  if (!isEmailVerified) return <Redirect href="/(auth)/verify-email" />;

  return (
    <AnalysisTrackerProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="profile"
          options={{ headerShown: true, title: "Profile" }}
        />
        <Stack.Screen
          name="profile-edit"
          options={{ headerShown: true, title: "Edit Profile" }}
        />
        <Stack.Screen
          name="exercise-catalog"
          options={{ headerShown: true, title: "Exercises" }}
        />
        <Stack.Screen
          name="exercise-detail"
          options={{ headerShown: true, title: "Exercise" }}
        />
        <Stack.Screen
          name="workout-detail"
          options={{ headerShown: true, title: "WorkoutPlan" }}
        />
        <Stack.Screen
          name="analysis-result"
          options={{ headerShown: true, title: "Form feedback" }}
        />
        <Stack.Screen
          name="workout-execute"
          options={{
            headerShown: true,
            title: "Workout in progress",
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="workout-builder"
          options={{ headerShown: true, title: "Build workout" }}
        />
        <Stack.Screen
          name="workout-generate"
          options={{ headerShown: true, title: "Generate with AI" }}
        />
        <Stack.Screen
          name="record-set"
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="dev-pipeline-check"
          options={{ headerShown: true, title: "Pipeline check" }}
        />
      </Stack>
      <AnalysisToast />
      {shouldAskAboutYou ? (
        <Redirect
          href={{ pathname: "/about-you", params: { returnTo: pathname } }}
        />
      ) : null}
    </AnalysisTrackerProvider>
  );
};

export default MainLayout;
