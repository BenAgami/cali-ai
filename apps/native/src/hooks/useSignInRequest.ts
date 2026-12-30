import { useState } from "react";

import { useStayOnScreen } from "@src/hooks/useStayOnScreen";

/**
 * Shared by all the sign-in screens, so only one sign-in runs at a time. Set at
 * once, unlike state, so a double tap can't start two.
 */
let isSignInRunning = false;

/** Runs a sign-in, and keeps the user on the screen until it ends. */
export const useSignInRequest = () => {
  const [isBusy, setIsBusy] = useState(false);
  useStayOnScreen({ isActive: isBusy });

  const runSignIn = async (signIn: () => Promise<void>) => {
    if (isSignInRunning) return;
    isSignInRunning = true;
    setIsBusy(true);
    try {
      await signIn();
    } finally {
      isSignInRunning = false;
      setIsBusy(false);
    }
  };

  return { isBusy, runSignIn };
};
