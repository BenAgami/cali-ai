import { useCallback } from "react";
import { router, useLocalSearchParams } from "expo-router";

import type { AuthSession } from "@repo/common";

import { useAuth } from "@src/context/AuthContext";

type EnterAppOptions = { isNewUser: boolean };

/** Starts the session and opens the first screen the user needs. */
export const useEnterApp = () => {
  const { startSession } = useAuth();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnTo = params.returnTo?.startsWith("/") ? params.returnTo : "/";

  return useCallback(
    async (session: AuthSession, { isNewUser }: EnterAppOptions) => {
      await startSession(session);
      // Otherwise, going back would return to the sign-in screens.
      if (router.canDismiss()) router.dismissAll();

      if (!session.user.isEmailVerified) {
        router.replace({
          pathname: "/verify-email",
          params: { returnTo, ...(isNewUser && { isNewUser: "true" }) },
        });
        return;
      }
      if (isNewUser) {
        router.replace({
          pathname: "/onboarding-body-metrics",
          params: { returnTo },
        });
        return;
      }
      router.replace(returnTo);
    },
    [startSession, returnTo],
  );
};
