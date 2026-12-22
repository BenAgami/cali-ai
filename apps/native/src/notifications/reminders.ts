import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

import type { ReminderConfig } from "@src/types/reminder";

const REMINDER_IDS_KEY = "workoutReminderIds";
const REMINDER_CONFIG_KEY = "workoutReminderConfig";
const WORKOUT_REMINDER_CHANNEL_ID = "workout-reminders";

type OwnedReminderConfig = ReminderConfig & { ownerUuid: string };

const readJson = async <T>(key: string): Promise<T | null> => {
  const stored = await AsyncStorage.getItem(key);
  if (stored === null) return null;
  try {
    return JSON.parse(stored) as T;
  } catch {
    return null;
  }
};

const createReminderChannel = async (): Promise<boolean> => {
  const channel = await Notifications.setNotificationChannelAsync(
    WORKOUT_REMINDER_CHANNEL_ID,
    {
      name: "Workout Reminders",
      importance: Notifications.AndroidImportance.MAX,
      enableVibrate: true,
    },
  );
  return channel?.importance !== Notifications.AndroidImportance.NONE;
};

const requestPermissions = async (): Promise<boolean> => {
  const isChannelEnabled =
    Platform.OS !== "android" || (await createReminderChannel());

  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return isChannelEnabled && status === Notifications.PermissionStatus.GRANTED;
};

export const getReminderConfig = () =>
  readJson<ReminderConfig>(REMINDER_CONFIG_KEY);

/** Cancels notifications that were scheduled but never recorded. */
export const cancelOrphanedReminders = async (): Promise<void> => {
  const ids = await readJson<string[]>(REMINDER_IDS_KEY);
  if (ids === null || ids.length === 0) {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }
};

export const cancelReminders = async (): Promise<void> => {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(REMINDER_IDS_KEY);
  await AsyncStorage.removeItem(REMINDER_CONFIG_KEY);
};

export const cancelRemindersOfOtherUsers = async (
  userUuid: string,
): Promise<void> => {
  const config = await getReminderConfig();
  if (config?.ownerUuid !== userUuid) await cancelReminders();
};

export const scheduleReminders = async (
  username: string,
  config: OwnedReminderConfig,
): Promise<boolean> => {
  const isGranted = await requestPermissions();
  if (!isGranted) return false;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const ids = await Promise.all(
    config.daysOfWeek.map((weekday) =>
      Notifications.scheduleNotificationAsync({
        content: {
          title: "Cali AI",
          body: `Hey ${username}, time for your workout!`,
          sound: "default",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: config.hour,
          minute: config.minute,
          channelId: WORKOUT_REMINDER_CHANNEL_ID,
        },
      }),
    ),
  );

  await AsyncStorage.setItem(REMINDER_IDS_KEY, JSON.stringify(ids));
  await AsyncStorage.setItem(REMINDER_CONFIG_KEY, JSON.stringify(config));
  return true;
};
