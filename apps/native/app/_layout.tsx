import { useEffect } from "react";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import ThemeProvider, { useTheme } from "@src/context/ThemeContext";
import { AuthProvider, useAuth } from "@src/context/AuthContext";
import { UnitsProvider } from "@src/context/UnitsContext";
import { WorkoutSettingsProvider } from "@src/context/WorkoutSettingsContext";
import { queryClient } from "@src/api/queryClient";

void SplashScreen.preventAutoHideAsync();

/** Welcome hides the splash screen itself. This is in case it never opens. */
const WELCOME_SPLASH_LIMIT_MS = 1500;

/** Keeps the splash screen until the first screen has something to show. */
const useSplashScreen = () => {
  const { isLoading, token } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (token) {
      SplashScreen.hide();
      return;
    }
    const timer = setTimeout(SplashScreen.hide, WELCOME_SPLASH_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [isLoading, token]);
};

/** Gives the navigation headers and tab bar the theme of the app. */
const RootStack = () => {
  const { currentTheme } = useTheme();
  useSplashScreen();

  return (
    <NavigationThemeProvider
      value={currentTheme === "dark" ? DarkTheme : DefaultTheme}
    >
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(setup)" options={{ headerShown: false }} />
        <Stack.Screen name="(main)" options={{ headerShown: false }} />
      </Stack>
    </NavigationThemeProvider>
  );
};

const AppLayout = () => {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <UnitsProvider>
              <WorkoutSettingsProvider>
                <SafeAreaProvider>
                  <RootStack />
                </SafeAreaProvider>
              </WorkoutSettingsProvider>
            </UnitsProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
};

export default AppLayout;
