import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import type { RestEndChoice } from "@src/constants/workoutSettings";
import {
  askForRestNotifications,
  getRestAlertBlocker,
  type RestAlertBlocker,
} from "@src/notifications/restAlert";

/** What keeps the rest alert from coming on time while the phone is locked. */
export const useRestAlertBlocker = (restEnd: RestEndChoice) => {
  const [blocker, setBlocker] = useState<RestAlertBlocker | null>(null);

  const [checkCount, setCheckCount] = useState(0);

  const checkAgain = useCallback(() => setCheckCount((count) => count + 1), []);

  useEffect(() => {
    let isCurrent = true;
    const check = async () => {
      const found =
        restEnd === "nothing" ? null : await getRestAlertBlocker(restEnd);
      if (isCurrent) setBlocker(found);
    };
    void check();
    return () => {
      isCurrent = false;
    };
  }, [restEnd, checkCount]);

  // The user changes all of them in the phone's settings.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") checkAgain();
    });
    return () => subscription.remove();
  }, [checkAgain]);

  const askForAccess = useCallback(async () => {
    await askForRestNotifications();
    checkAgain();
  }, [checkAgain]);

  return { blocker, askForAccess };
};
