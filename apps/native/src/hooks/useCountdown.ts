import { useState, useEffect, useCallback } from "react";

export interface UseCountdownReturn {
  secondsLeft: number;
  isRunning: boolean;
  /** In epoch milliseconds, or null while nothing is counted. */
  endsAt: number | null;
  start: (seconds?: number) => void;
  skip: () => void;
}

/**
 * Counts down to a fixed end time instead of counting ticks, because phones
 * pause timers while the app is in the background.
 */
export const useCountdown = (initialSeconds: number): UseCountdownReturn => {
  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);
  const [endsAt, setEndsAt] = useState<number | null>(null);

  const start = useCallback(
    (seconds?: number) => {
      const next = typeof seconds === "number" ? seconds : initialSeconds;
      setSecondsLeft(next);
      setEndsAt(next > 0 ? Date.now() + next * 1000 : null);
    },
    [initialSeconds],
  );

  const skip = useCallback(() => {
    setSecondsLeft(0);
    setEndsAt(null);
  }, []);

  useEffect(() => {
    if (endsAt === null) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) setEndsAt(null);
    }, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  return { secondsLeft, isRunning: endsAt !== null, endsAt, start, skip };
};
