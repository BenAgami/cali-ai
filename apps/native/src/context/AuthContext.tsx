import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AuthSession } from "@repo/common";

import {
  registerEmailNotVerifiedHandler,
  registerUnauthenticatedHandler,
} from "@src/api/client";
import { queryClient } from "@src/api/queryClient";
import { tokenStore } from "@src/api/tokenStore";
import {
  cancelReminders,
  cancelRemindersOfOtherUsers,
} from "@src/notifications/reminders";
import { clearGeneratedPlan } from "@src/state/generatedPlanStore";
import { clearPickedExercise } from "@src/state/pickedExerciseStore";
import { clearRecordedSetDone } from "@src/state/recordedSetStore";

const SIGNED_IN_BEFORE_KEY = "has_signed_in_before";

const rememberSignIn = async () => {
  try {
    await AsyncStorage.setItem(SIGNED_IN_BEFORE_KEY, "true");
  } catch (e) {
    console.warn("[AuthContext] Failed to remember the sign-in", e);
  }
};

type EndSessionOptions = {
  shouldCancelReminders: boolean;
  /** After deleting the account, so the app starts at Welcome again. */
  shouldForgetSignIn?: boolean;
};

type AuthContextType = {
  token: string | null;
  /** Decides whether a signed-out user sees Log in or Welcome. */
  hasSignedInBefore: boolean;
  /** True until the API says otherwise, since a stored token may be old. */
  isEmailVerified: boolean;
  markEmailVerified: () => void;
  startSession: (session: AuthSession) => Promise<void>;
  /** Never rejects: every cleanup step runs even if another one fails. */
  endSession: (options: EndSessionOptions) => Promise<void>;
  isLoading: boolean;
};

const AuthContext = createContext<AuthContextType>({
  token: null,
  hasSignedInBefore: false,
  isEmailVerified: true,
  markEmailVerified: () => {},
  startSession: async () => {},
  endSession: async () => {},
  isLoading: true,
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [token, setToken] = useState<string | null>(null);
  const [hasSignedInBefore, setHasSignedInBefore] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadToken = async () => {
      try {
        const stored = await tokenStore.getAccessToken();
        setToken(stored);
        return stored;
      } catch (e) {
        console.warn("[AuthContext] Failed to load token from storage", e);
        return null;
      }
    };
    const loadSignedInBefore = async () => {
      try {
        const stored = await AsyncStorage.getItem(SIGNED_IN_BEFORE_KEY);
        setHasSignedInBefore(stored === "true");
      } catch (e) {
        console.warn("[AuthContext] Failed to load the earlier sign-in", e);
      }
    };
    const load = async () => {
      const [storedToken] = await Promise.all([
        loadToken(),
        loadSignedInBefore(),
      ]);
      // Users who signed in before the app started to remember it.
      if (storedToken) {
        setHasSignedInBefore(true);
        void rememberSignIn();
      }
      setIsLoading(false);
    };
    void load();
  }, []);

  const startSession = useCallback(async (session: AuthSession) => {
    queryClient.clear();
    try {
      await cancelRemindersOfOtherUsers(session.user.uuid);
    } catch (e) {
      console.warn("[AuthContext] Failed to check reminder owner", e);
    }
    await tokenStore.startSession(session);
    await rememberSignIn();
    setHasSignedInBefore(true);
    setIsEmailVerified(session.user.isEmailVerified);
    setToken(session.token);
  }, []);

  const markEmailVerified = useCallback(() => setIsEmailVerified(true), []);

  const endSession = useCallback(
    async ({
      shouldCancelReminders,
      shouldForgetSignIn = false,
    }: EndSessionOptions) => {
      if (shouldForgetSignIn) setHasSignedInBefore(false);
      setToken(null);
      queryClient.clear();
      clearGeneratedPlan();
      clearPickedExercise();
      clearRecordedSetDone();

      const results = await Promise.allSettled([
        tokenStore.endSession(),
        shouldCancelReminders ? cancelReminders() : undefined,
        shouldForgetSignIn
          ? AsyncStorage.removeItem(SIGNED_IN_BEFORE_KEY)
          : undefined,
      ]);
      for (const result of results) {
        if (result.status === "rejected") {
          console.warn("[AuthContext] Session cleanup failed", result.reason);
        }
      }
    },
    [],
  );

  useEffect(() => {
    registerUnauthenticatedHandler(() => {
      void endSession({ shouldCancelReminders: false });
    });
  }, [endSession]);

  useEffect(() => {
    registerEmailNotVerifiedHandler(() => setIsEmailVerified(false));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        hasSignedInBefore,
        isEmailVerified,
        markEmailVerified,
        startSession,
        endSession,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};
