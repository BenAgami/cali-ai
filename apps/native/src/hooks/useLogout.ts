import { useState } from "react";

import { authApi } from "@src/api";
import { useAuth } from "@src/context/AuthContext";

export const useLogout = () => {
  const { endSession } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const handleSignOut = async () => {
    setIsLoading(true);
    try {
      await authApi.logout();
    } catch {
      // Best effort: the local session always ends below.
    }
    await endSession({ shouldCancelReminders: true });
    setIsLoading(false);
  };

  return { handleSignOut, isLoading };
};
