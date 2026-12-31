import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import {
  askForRestNotifications,
  getRestAlertBlocker,
  type RestAlertBlocker,
} from "@src/notifications/restAlert";

/** What keeps the rest alert from coming on time while the phone is locked. */
export const useRestAlertBlocker = () => {
  const [blocker, setBlocker] = useState<RestAlertBlocker | null>(null);

  const refresh = useCallback(async () => {
    setBlocker(await getRestAlertBlocker());
  }, []);

  useEffect(() => {
    void refresh();
    // The user changes both of them in the phone's settings.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const askForAccess = useCallback(async () => {
    await askForRestNotifications();
    await refresh();
  }, [refresh]);

  return { blocker, askForAccess };
};
