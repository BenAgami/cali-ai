import { requireOptionalNativeModule } from "expo";

type ExactAlarmsModule = {
  canSchedule: () => boolean;
  openSettings: () => void;
};

/** In `modules/exact-alarms`. Null on an iPhone, where alarms are on time. */
const exactAlarms =
  requireOptionalNativeModule<ExactAlarmsModule>("ExactAlarms");

export const canScheduleExactAlarms = (): boolean =>
  exactAlarms?.canSchedule() ?? true;

/** Opens the page of the phone's settings where the user allows them. */
export const openExactAlarmSettings = () => exactAlarms?.openSettings();
