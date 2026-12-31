import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

import type { RestEndChoice } from "@src/constants/workoutSettings";
import { canScheduleExactAlarms } from "@src/utils/exactAlarms";

/** Fixed, so there is never more than one, and reminders stay untouched. */
export const REST_ALERT_ID = "rest-end";
/** The sound beeps at 3, 2 and 1, and longer at 0. */
export const REST_SOUND_LEAD_MS = 3000;
export const REST_VIBRATION_PATTERN = [0, 400, 200, 400];

/** Both files are in the app itself: see the plugins in `app.json`. */
const SOUND_FILE = "rest_end.wav";
/** An iPhone only vibrates for a notification that has a sound. */
const SILENT_SOUND_FILE = "rest_end_silent.wav";
/** Less than this, and the app would schedule it too late. */
const MIN_NOTICE_MS = 1000;

/** `permission` can still be asked for. `notifications` needs the settings. */
export type RestAlertBlocker =
  | "permission"
  | "notifications"
  | "channel"
  | "exactAlarms";

type AlertChoice = Exclude<RestEndChoice, "nothing">;

type RestNotification = {
  leadMs: number;
  channel: { id: string } & Notifications.NotificationChannelInput;
  content: Notifications.NotificationContentInput;
};

const REST_NOTIFICATIONS: Record<AlertChoice, RestNotification> = {
  sound: {
    leadMs: REST_SOUND_LEAD_MS,
    channel: {
      id: "rest-end-sound",
      name: "Rest ends: sound",
      importance: Notifications.AndroidImportance.HIGH,
      sound: SOUND_FILE,
      enableVibrate: false,
    },
    content: {
      title: "Rest is almost over",
      body: "Get ready for your next set.",
      sound: SOUND_FILE,
    },
  },
  vibrate: {
    leadMs: 0,
    channel: {
      id: "rest-end-vibration",
      name: "Rest ends: vibration",
      importance: Notifications.AndroidImportance.HIGH,
      sound: null,
      enableVibrate: true,
      vibrationPattern: REST_VIBRATION_PATTERN,
    },
    content: {
      title: "Rest is over",
      body: "Time for your next set.",
      sound: Platform.OS === "ios" ? SILENT_SOUND_FILE : false,
      vibrate: REST_VIBRATION_PATTERN,
    },
  },
};

/** On an iPhone, a date trigger drops the milliseconds and comes early. */
const createTrigger = (
  date: number,
  channelId: string,
): Notifications.SchedulableNotificationTriggerInput =>
  Platform.OS === "ios"
    ? {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: (date - Date.now()) / 1000,
      }
    : {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId,
      };

let lastTask: Promise<void> = Promise.resolve();

/** One at a time, so a cancel can't overtake the scheduling before it. */
const runInOrder = (task: () => Promise<void>): Promise<void> => {
  lastTask = lastTask.then(task).catch((e: unknown) => {
    console.warn("[restAlert] Failed to update the rest notification", e);
  });
  return lastTask;
};

/** For when the phone is locked. The open app plays the alert itself. */
export const scheduleRestNotification = (
  choice: AlertChoice,
  restEndsAt: number,
): Promise<void> =>
  runInOrder(async () => {
    const { leadMs, channel, content } = REST_NOTIFICATIONS[choice];
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;

    const { id: channelId, ...channelInput } = channel;
    await Notifications.setNotificationChannelAsync(channelId, channelInput);

    const date = restEndsAt - leadMs;
    const isTooLate = date - Date.now() < MIN_NOTICE_MS;
    // The beeps would end after rest does, but "Rest is over" can come now.
    if (isTooLate && leadMs > 0) return;
    await Notifications.scheduleNotificationAsync({
      identifier: REST_ALERT_ID,
      content,
      trigger: isTooLate ? { channelId } : createTrigger(date, channelId),
    });
  });

/** Also removes it from the lock screen. Never rejects. */
export const cancelRestNotification = (): Promise<void> =>
  runInOrder(async () => {
    await Notifications.cancelScheduledNotificationAsync(REST_ALERT_ID);
    await Notifications.dismissNotificationAsync(REST_ALERT_ID);
  });

/** Shows nothing once the user has refused as often as the phone allows. */
export const askForRestNotifications = async (): Promise<void> => {
  try {
    // Android reports "denied" before the first question, so ask by this.
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (granted || !canAskAgain) return;
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
  } catch (e) {
    console.warn("[restAlert] Failed to ask for notifications", e);
  }
};

/** Android lets the user turn off one kind of notification: a channel. */
const isChannelOff = async (channelId: string): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const channel = await Notifications.getNotificationChannelAsync(channelId);
  return channel?.importance === Notifications.AndroidImportance.NONE;
};

export const getRestAlertBlocker = async (
  choice: AlertChoice,
): Promise<RestAlertBlocker | null> => {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (!granted) return canAskAgain ? "permission" : "notifications";
  if (await isChannelOff(REST_NOTIFICATIONS[choice].channel.id)) {
    return "channel";
  }
  return canScheduleExactAlarms() ? null : "exactAlarms";
};
