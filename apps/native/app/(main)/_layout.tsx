import React from "react";
import { Redirect, Stack } from "expo-router";

import AnalysisToast from "@src/components/formAnalysis/AnalysisToast";
import { AnalysisTrackerProvider } from "@src/context/AnalysisTrackerContext";
import { useAuth } from "@src/context/AuthContext";

const MainLayout: React.FC = () => {
  const { token, isEmailVerified, isLoading } = useAuth();

  if (isLoading) return null;
  if (!token) return <Redirect href="/(auth)/login" />;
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
          name="delete-account"
          options={{ headerShown: true, title: "Delete account" }}
        />
        <Stack.Screen
          name="onboarding-body-metrics"
          options={{
            headerShown: true,
            title: "About you",
            headerBackVisible: false,
            gestureEnabled: false,
          }}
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
        <Stack.Screen
          name="dev-google-nonce-check"
          options={{ headerShown: true, title: "Google nonce check" }}
        />
        <Stack.Screen name="dev-auth-components" />
      </Stack>
      <AnalysisToast />
    </AnalysisTrackerProvider>
  );
};

export default MainLayout;
