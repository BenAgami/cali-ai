import { useEffect, useState } from "react";
import EventSource from "react-native-sse";
import StatusCode from "http-status-codes";
import {
  analysisStatusEventSchema,
  isTerminalAnalysisEvent,
  type AnalysisStatusEvent,
} from "@repo/common";

import { buildApiUrl } from "@src/api/client";
import { tokenStore } from "@src/api/tokenStore";
import { RECORDED_SET_ROUTES } from "@src/constants/routes";
import { useAuth } from "@src/context/AuthContext";

const RECONNECT_INTERVAL_MS = 3_000;
const SESSION_EXPIRED_MESSAGE = "Session expired. Please log in again.";

const parseStatusEvent = (data: string | null): AnalysisStatusEvent | null => {
  if (data === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  const parsed = analysisStatusEventSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const useAnalysisStatus = (
  recordedSetId: number | null,
  runKey: string | null,
) => {
  const { token: sessionToken } = useAuth();
  const [event, setEvent] = useState<AnalysisStatusEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // A new session revokes the token of an open stream, so it must reopen.
    if (sessionToken === null) return;
    if (recordedSetId === null || runKey === null) return;

    let source: EventSource<"status"> | null = null;
    let isCancelled = false;
    setEvent(null);
    setError(null);

    void (async () => {
      // The stored token may be newer: a refresh doesn't update `sessionToken`.
      const token = await tokenStore.getAccessToken();
      if (isCancelled) return;

      source = new EventSource<"status">(
        buildApiUrl(RECORDED_SET_ROUTES.status(recordedSetId)),
        {
          headers: { Authorization: `Bearer ${token ?? ""}` },
          pollingInterval: RECONNECT_INTERVAL_MS,
        },
      );

      source.addEventListener("status", (message) => {
        const next = parseStatusEvent(message.data);
        if (next === null) return;
        setEvent((current) => {
          if (
            current !== null &&
            !isTerminalAnalysisEvent(next) &&
            next.progress_percent < current.progress_percent
          ) {
            return current;
          }
          return next;
        });
        if (isTerminalAnalysisEvent(next)) source?.close();
      });

      source.addEventListener("error", (message) => {
        if (
          message.type === "error" &&
          message.xhrStatus === StatusCode.UNAUTHORIZED
        ) {
          setError(SESSION_EXPIRED_MESSAGE);
          source?.close();
        }
        // Other errors: react-native-sse reconnects on its own.
      });
    })();

    return () => {
      isCancelled = true;
      source?.close();
    };
  }, [recordedSetId, runKey, sessionToken]);

  return { event, error };
};
