import * as SecureStore from "expo-secure-store";
import type { AuthTokens } from "@repo/common";

const ACCESS_TOKEN_KEY = "cali_access_token";
const REFRESH_TOKEN_KEY = "cali_refresh_token";

// Changes whenever a session starts or ends, so late results can be recognised.
let currentSessionId = 0;

// The two tokens are stored separately. Writes run one at a time, so a sign-out
// can't land between them and leave one behind.
let lastWrite: Promise<void> = Promise.resolve();

const enqueueWrite = (write: () => Promise<void>): Promise<void> => {
  const result = lastWrite.then(write);
  lastWrite = result.catch(() => {});
  return result;
};

const writeTokens = async ({ token, refreshToken }: AuthTokens) => {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
};

export const tokenStore = {
  getSessionId: () => currentSessionId,
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),

  startSession: (tokens: AuthTokens): Promise<void> => {
    currentSessionId += 1;
    return enqueueWrite(() => writeTokens(tokens));
  },

  /** Does nothing if the session has ended since the refresh started. */
  saveRefreshedTokens: (sessionId: number, tokens: AuthTokens): Promise<void> =>
    enqueueWrite(async () => {
      if (sessionId === currentSessionId) await writeTokens(tokens);
    }),

  endSession: (): Promise<void> => {
    currentSessionId += 1;
    return enqueueWrite(async () => {
      await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY).catch(() => {});
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => {});
    });
  },
};
