import StatusCode from "http-status-codes";
import { gzipSync, strToU8 } from "fflate";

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

const resolveMessage = (status: number, backendMessage?: string): string =>
  backendMessage ?? FALLBACK_MESSAGES[status] ?? GENERIC_ERROR_MESSAGE;

type ApiResponse = {
  status: number;
  isOk: boolean;
  contentType: string;
  body: string;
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
    );
  }
  return json.data as T;
};

const refreshTokens = async (): Promise<boolean> => {
  const refreshToken = await tokenStore.getRefreshToken();
  if (!refreshToken) return false;

  try {
    const refreshRes = await sendRequest(
      "/api/auth/refresh",
      { method: "POST", body: JSON.stringify({ refreshToken }) },
      false,
    );
    if (!refreshRes.isOk) return false;

    const refreshJson = JSON.parse(refreshRes.body) as Record<string, unknown>;
    const data = refreshJson?.data as Record<string, unknown> | undefined;
    if (typeof data?.token !== "string") return false;

    await tokenStore.setTokens(
      data.token,
      typeof data.refreshToken === "string" ? data.refreshToken : undefined,
    );
    return true;
  } catch {
    return false;
  }
};

let inFlightRefresh: Promise<boolean> | null = null;

const refreshTokensOnce = (): Promise<boolean> => {
  inFlightRefresh ??= refreshTokens().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
};

const tryRefreshAndRetry = async <T>(
  path: string,
  init: RequestInit,
  timeoutMs?: number,
): Promise<T> => {
  const isRefreshed = await refreshTokensOnce();
  if (isRefreshed) {
    const retryRes = await sendRequest(path, init, true, timeoutMs);
    return parseResponse<T>(retryRes);
  }

  await tokenStore.clearTokens();
  onUnauthenticated?.();
  throw new ApiError(
    StatusCode.UNAUTHORIZED,
    resolveMessage(StatusCode.UNAUTHORIZED),
  );
};

type RequestOptions = { timeoutMs?: number };

const request = async <T>(
  path: string,
  init: RequestInit,
  options?: RequestOptions,
): Promise<T> => {
  const res = await sendRequest(path, init, true, options?.timeoutMs);
  if (res.status === StatusCode.UNAUTHORIZED) {
    return tryRefreshAndRetry<T>(path, init, options?.timeoutMs);
  }
  return parseResponse<T>(res);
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
