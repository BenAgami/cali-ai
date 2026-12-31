import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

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
import { cancelRestNotification } from "@src/notifications/restAlert";
import { clearGeneratedPlan } from "@src/state/generatedPlanStore";
import { clearPickedExercise } from "@src/state/pickedExerciseStore";
import { clearRecordedSetDone } from "@src/state/recordedSetStore";

type EndSessionOptions = { shouldCancelReminders: boolean };

type AuthContextType = {
  token: string | null;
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
  const [isEmailVerified, setIsEmailVerified] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadToken = async () => {
      try {
        const stored = await tokenStore.getAccessToken();
        setToken(stored);
      } catch (e) {
        console.warn("[AuthContext] Failed to load token from storage", e);
      } finally {
        setIsLoading(false);
      }
    };
    void loadToken();
  }, []);

  const startSession = useCallback(async (session: AuthSession) => {
    queryClient.clear();
    try {
      await cancelRemindersOfOtherUsers(session.user.uuid);
    } catch (e) {
      console.warn("[AuthContext] Failed to check reminder owner", e);
    }
    await tokenStore.startSession(session);
    setIsEmailVerified(session.user.isEmailVerified);
    setToken(session.token);
  }, []);

  const markEmailVerified = useCallback(() => setIsEmailVerified(true), []);

  const endSession = useCallback(
    async ({ shouldCancelReminders }: EndSessionOptions) => {
      setToken(null);
      queryClient.clear();
      clearGeneratedPlan();
      clearPickedExercise();
      clearRecordedSetDone();

      const results = await Promise.allSettled([
        tokenStore.endSession(),
        cancelRestNotification(),
        shouldCancelReminders ? cancelReminders() : undefined,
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
