import { useCallback, useRef, useState } from "react";

/** Runs one request at a time and says which one is running. */
export const usePendingAction = <Action extends string>() => {
  /** Set at once, unlike state, so a double tap can't start two. */
  const isRunning = useRef(false);
  const [pendingAction, setPendingAction] = useState<Action | null>(null);

  const runAction = useCallback(
    async (action: Action, request: () => Promise<void>) => {
      if (isRunning.current) return;
      isRunning.current = true;
      setPendingAction(action);
      try {
        await request();
      } finally {
        isRunning.current = false;
        setPendingAction(null);
      }
    },
    [],
  );

  return { pendingAction, runAction };
};
