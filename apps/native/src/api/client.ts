import StatusCode from "http-status-codes";
import { gzipSync, strToU8 } from "fflate";
import {
  API_ERROR_CODES,
  authTokensSchema,
  type AuthTokens,
} from "@repo/common";

import { tokenStore } from "./tokenStore";
import { ApiError } from "./errors";
import { GENERIC_ERROR_MESSAGE } from "@src/constants/messages";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL as string | undefined;
if (!API_BASE) throw new Error("EXPO_PUBLIC_API_BASE_URL is not set in .env");

export const buildApiUrl = (path: string): string => `${API_BASE}${path}`;

const TIMEOUT_MS = 10_000;

// Android holds JS timers while the app is in the background, so on return an
// overdue timeout fires together with a response that has already arrived. The
// grace period lets that response finish.
const TIMEOUT_GRACE_MS = 1_000;

const FALLBACK_MESSAGES: Partial<Record<number, string>> = {
  [StatusCode.BAD_REQUEST]: "Invalid request.",
  [StatusCode.UNAUTHORIZED]: "Session expired. Please log in again.",
  [StatusCode.FORBIDDEN]: "You don't have permission to do that.",
  [StatusCode.NOT_FOUND]: "Not found.",
  [StatusCode.UNPROCESSABLE_ENTITY]: "Invalid data submitted.",
};

let onUnauthenticated: (() => void) | null = null;

export const registerUnauthenticatedHandler = (fn: () => void) => {
  onUnauthenticated = fn;
};

let onEmailNotVerified: (() => void) | null = null;

export const registerEmailNotVerifiedHandler = (fn: () => void) => {
  onEmailNotVerified = fn;
};

const resolveMessage = (status: number, backendMessage?: string): string =>
  backendMessage ?? FALLBACK_MESSAGES[status] ?? GENERIC_ERROR_MESSAGE;

type ApiResponse = {
  status: number;
  isOk: boolean;
  contentType: string;
  retryAfterSeconds: number | undefined;
  body: string;
};

const parseRetryAfter = (header: string | null): number | undefined => {
  const seconds = Number(header);
  return seconds > 0 ? seconds : undefined;
};

const parseJson = (res: ApiResponse): Record<string, unknown> => {
  if (!res.contentType.includes("application/json")) {
    throw new ApiError(res.status, "Unexpected response format.");
  }
  try {
    return JSON.parse(res.body) as Record<string, unknown>;
  } catch {
    throw new ApiError(res.status, "Unexpected response format.");
  }
};

const fetchWithBody = async (
  path: string,
  init: RequestInit,
  shouldAttachAuth: boolean,
  signal: AbortSignal,
): Promise<ApiResponse> => {
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string>),
  };

  if (shouldAttachAuth) {
    const token = await tokenStore.getAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  if (init.body && typeof init.body === "string") {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers, signal });

  return {
    status: res.status,
    isOk: res.ok,
    contentType: res.headers.get("content-type") ?? "",
    retryAfterSeconds: parseRetryAfter(res.headers.get("retry-after")),
    body: res.status === StatusCode.NO_CONTENT ? "" : await res.text(),
  };
};

const sendRequest = async (
  path: string,
  init: RequestInit,
  shouldAttachAuth: boolean,
  timeoutMs: number = TIMEOUT_MS,
): Promise<ApiResponse> => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Raced instead of relying on the abort: on Android, an aborted `expo/fetch`
  // body read can resolve with truncated text instead of rejecting.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timer = setTimeout(() => {
        reject(new ApiError(0, "Request timed out. Please try again."));
        controller.abort();
      }, TIMEOUT_GRACE_MS);
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      fetchWithBody(path, init, shouldAttachAuth, controller.signal),
      timeout,
    ]);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, "Network error. Please check your connection.");
  } finally {
    clearTimeout(timer);
  }
};

const parseResponse = <T>(res: ApiResponse): T => {
  if (res.status === StatusCode.NO_CONTENT) {
    return undefined as unknown as T;
  }
  const json = parseJson(res);
  if (!res.isOk || !json.success) {
    throw new ApiError(
      res.status,
      resolveMessage(res.status, json.message as string | undefined),
      typeof json.code === "string" ? json.code : undefined,
      res.retryAfterSeconds,
    );
  }
  return json.data as T;
};

type RefreshOutcome = "refreshed" | "rejected";

const refreshTokens = async (sessionId: number): Promise<RefreshOutcome> => {
  const refreshToken = await tokenStore.getRefreshToken();
  if (!refreshToken) return "rejected";

  const res = await sendRequest(
    "/api/auth/refresh",
    { method: "POST", body: JSON.stringify({ refreshToken }) },
    false,
  );
  if (
    res.status === StatusCode.UNAUTHORIZED ||
    res.status === StatusCode.BAD_REQUEST
  ) {
    return "rejected";
  }

  let tokens: AuthTokens;
  try {
    tokens = authTokensSchema.parse(parseResponse<unknown>(res));
  } catch {
    throw new ApiError(0, GENERIC_ERROR_MESSAGE);
  }
  await tokenStore.saveRefreshedTokens(sessionId, tokens);
  return "refreshed";
};

let inFlightRefresh: {
  sessionId: number;
  outcome: Promise<RefreshOutcome>;
} | null = null;

const refreshTokensOnce = (sessionId: number): Promise<RefreshOutcome> => {
  if (inFlightRefresh?.sessionId === sessionId) return inFlightRefresh.outcome;

  const refresh = {
    sessionId,
    outcome: refreshTokens(sessionId).finally(() => {
      if (inFlightRefresh === refresh) inFlightRefresh = null;
    }),
  };
  inFlightRefresh = refresh;
  return refresh.outcome;
};

const createUnauthorizedError = () =>
  new ApiError(
    StatusCode.UNAUTHORIZED,
    resolveMessage(StatusCode.UNAUTHORIZED),
  );

const assertSessionIsCurrent = (sessionId: number) => {
  if (sessionId !== tokenStore.getSessionId()) throw createUnauthorizedError();
};

const tryRefreshAndRetry = async <T>(
  path: string,
  init: RequestInit,
  sessionId: number,
  timeoutMs?: number,
): Promise<T> => {
  assertSessionIsCurrent(sessionId);
  const outcome = await refreshTokensOnce(sessionId);
  assertSessionIsCurrent(sessionId);

  if (outcome === "refreshed") {
    const retryRes = await sendRequest(path, init, true, timeoutMs);
    return parseResponse<T>(retryRes);
  }

  onUnauthenticated?.();
  throw createUnauthorizedError();
};

/** Gets a new token pair, whose claims match the user's current state. */
export const refreshSession = async (): Promise<void> => {
  const sessionId = tokenStore.getSessionId();
  const outcome = await refreshTokensOnce(sessionId);
  assertSessionIsCurrent(sessionId);
  if (outcome === "refreshed") return;

  onUnauthenticated?.();
  throw createUnauthorizedError();
};

const isEmailNotVerifiedError = (error: unknown): boolean =>
  error instanceof ApiError &&
  error.code === API_ERROR_CODES.EMAIL_NOT_VERIFIED;

type RequestOptions = {
  timeoutMs?: number;
  /**
   * False for a request that must not be sent twice, such as one with a
   * single-use token. It is sent without the session, and a 401 is an error.
   */
  shouldUseSession?: boolean;
};

const request = async <T>(
  path: string,
  init: RequestInit,
  options?: RequestOptions,
): Promise<T> => {
  const sessionId = tokenStore.getSessionId();
  const shouldUseSession = options?.shouldUseSession ?? true;
  try {
    const res = await sendRequest(
      path,
      init,
      shouldUseSession,
      options?.timeoutMs,
    );
    if (shouldUseSession && res.status === StatusCode.UNAUTHORIZED) {
      return await tryRefreshAndRetry<T>(
        path,
        init,
        sessionId,
        options?.timeoutMs,
      );
    }
    return parseResponse<T>(res);
  } catch (error) {
    const isCurrentSession = sessionId === tokenStore.getSessionId();
    if (isCurrentSession && isEmailNotVerifiedError(error)) {
      onEmailNotVerified?.();
    }
    throw error;
  }
};

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),

  post: <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body) }, options),

  postGzipJson: <T>(path: string, body: unknown) =>
    request<T>(path, {
      method: "POST",
      body: gzipSync(strToU8(JSON.stringify(body))),
      headers: { "Content-Type": "application/gzip" },
    }),

  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),

  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }),

  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
