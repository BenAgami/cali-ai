import { router, useLocalSearchParams } from "expo-router";

/** Moves between the sign-in screens and keeps `returnTo` on the way. */
export const useAuthNavigation = () => {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const params = returnTo ? { returnTo } : {};

  return {
    openLogin: () => router.push({ pathname: "/login", params }),
    openRegister: () => router.push({ pathname: "/register", params }),
    /** Replaces the screen, so Back leads to Welcome from both. */
    switchToLogin: () => router.replace({ pathname: "/login", params }),
    switchToRegister: () => router.replace({ pathname: "/register", params }),
    backToWelcome: () => router.dismissTo({ pathname: "/welcome", params }),
  };
};
