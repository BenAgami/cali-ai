import { useEffect } from "react";
import { AppState } from "react-native";

import { useWorkoutSettings } from "@src/context/WorkoutSettingsContext";
import {
  askForRestNotifications,
  cancelRestNotification,
  scheduleRestNotification,
} from "@src/notifications/restAlert";
import { playRestAlertAt } from "@src/utils/playRestAlert";

/**
 * Alerts the user when rest ends, in the way they chose. `restEndsAt` is null
 * while they aren't resting.
 */
export const useRestAlert = (restEndsAt: number | null) => {
  const { restEnd } = useWorkoutSettings();

  useEffect(() => {
    if (restEnd !== "nothing") void askForRestNotifications();
  }, [restEnd]);

  useEffect(() => {
    if (restEndsAt === null || restEnd === "nothing") return;
    const stopAlert = playRestAlertAt(restEnd, restEndsAt);
    void scheduleRestNotification(restEnd, restEndsAt);
    return () => {
      stopAlert();
      // In the background, the notification is the only alert.
      if (AppState.currentState !== "background") void cancelRestNotification();
    };
  }, [restEndsAt, restEnd]);

  // Rest can end in the background, which leaves the notification behind.
  useEffect(() => {
    if (restEndsAt !== null) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void cancelRestNotification();
    });
    return () => subscription.remove();
  }, [restEndsAt]);
};
