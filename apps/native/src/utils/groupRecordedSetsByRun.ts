export type RecordedSetRun<T> = {
  /** Null for sets not linked to a workout run (standalone recordings). */
  runId: number | null;
  firstPerformedAt: string;
  items: T[];
};

/**
 * Groups sets by workout run, newest run first; expects `items` already sorted
 * newest first. Standalone sets (`runId: null`) always form the last group.
 */
export const groupRecordedSetsByRun = <
  T extends { workoutLogId: number | null; performedAt: string },
>(
  items: T[],
): RecordedSetRun<T>[] => {
  const groups = new Map<number | null, RecordedSetRun<T>>();
  for (const item of items) {
    const group = groups.get(item.workoutLogId);
    if (group) {
      group.items.push(item);
      group.firstPerformedAt = item.performedAt;
    } else {
      groups.set(item.workoutLogId, {
        runId: item.workoutLogId,
        firstPerformedAt: item.performedAt,
        items: [item],
      });
    }
  }
  const runs = [...groups.values()];
  return [
    ...runs.filter((run) => run.runId !== null),
    ...runs.filter((run) => run.runId === null),
  ];
};
