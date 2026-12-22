import { useState, useEffect, useCallback } from "react";

import {
  cancelOrphanedReminders,
  cancelReminders,
  getReminderConfig,
  scheduleReminders,
} from "@src/notifications/reminders";
import type { DayOfWeek, ReminderConfig } from "@src/types/reminder";

type ReminderOwner = { uuid: string; username: string };

export const useNotificationReminder = ({ uuid, username }: ReminderOwner) => {
  const [reminderConfig, setReminderConfig] = useState<ReminderConfig | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setReminderConfig(await getReminderConfig());
      setIsLoading(false);
    })();
  }, []);

  useEffect(() => {
    void cancelOrphanedReminders();
  }, []);

  const scheduleReminder = useCallback(
    async (
      hour: number,
      minute: number,
      daysOfWeek: DayOfWeek[],
    ): Promise<boolean> => {
      const config = { hour, minute, daysOfWeek, ownerUuid: uuid };
      const isScheduled = await scheduleReminders(username, config);
      if (isScheduled) setReminderConfig(config);
      return isScheduled;
    },
    [uuid, username],
  );

  const cancelReminder = useCallback(async () => {
    await cancelReminders();
    setReminderConfig(null);
  }, []);

  return {
    reminderConfig,
    isLoading,
    scheduleReminder,
    cancelReminder,
  };
};
