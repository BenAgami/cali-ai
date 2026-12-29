import { useRef, useState } from "react";
import { Platform } from "react-native";
import { StatusCodes } from "http-status-codes";
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
} from "react-native-nitro-google-signin";

import { API_ERROR_CODES } from "@repo/common";

import { ApiError, authApi } from "@src/api";
import {
  APPLE_NOT_CONNECTED_MESSAGE,
  GOOGLE_UNAVAILABLE_MESSAGE,
  NO_GOOGLE_ACCOUNT_MESSAGE,
  SOCIAL_ACCOUNT_EXISTS_MESSAGE,
  SOCIAL_EMAIL_REQUIRED_MESSAGE,
} from "@src/constants/authMessages";
import { useEnterApp } from "@src/hooks/useEnterApp";
import type { FormMessage } from "@src/types/form";
import { toAuthFormMessage } from "@src/utils/authErrors";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID as
  | string
  | undefined;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID as
  | string
  | undefined;

const isGoogleConfigured = Boolean(
  WEB_CLIENT_ID && (Platform.OS !== "ios" || IOS_CLIENT_ID),
);

const MESSAGE_BY_CODE: Partial<Record<string, FormMessage>> = {
  [API_ERROR_CODES.ACCOUNT_EXISTS]: SOCIAL_ACCOUNT_EXISTS_MESSAGE,
  [API_ERROR_CODES.EMAIL_REQUIRED]: SOCIAL_EMAIL_REQUIRED_MESSAGE,
};

const GOOGLE_FAILURE_STATUSES: number[] = [
  StatusCodes.UNAUTHORIZED,
  StatusCodes.SERVICE_UNAVAILABLE,
];

const toGoogleMessage = (error: unknown): FormMessage => {
  if (!(error instanceof ApiError)) return GOOGLE_UNAVAILABLE_MESSAGE;
  const message = error.code ? MESSAGE_BY_CODE[error.code] : undefined;
  if (message) return message;
  return GOOGLE_FAILURE_STATUSES.includes(error.status)
    ? GOOGLE_UNAVAILABLE_MESSAGE
    : toAuthFormMessage(error);
};

const isCancellation = (error: unknown): boolean =>
  isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED;

type GoogleResult =
  | { type: "token"; idToken: string }
  | { type: "cancelled" }
  | { type: "failed"; message: FormMessage };

/** The library sends the nonce unchanged, as the API expects. */
const requestGoogleToken = async (): Promise<GoogleResult> => {
  if (!WEB_CLIENT_ID || !isGoogleConfigured) {
    return { type: "failed", message: GOOGLE_UNAVAILABLE_MESSAGE };
  }
  const { nonce } = await authApi.createNonce();
  GoogleOneTapSignIn.configure({
    webClientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    nonce,
  });

  const response = await GoogleOneTapSignIn.presentExplicitSignIn();
  if (isSuccessResponse(response)) {
    return { type: "token", idToken: response.data.idToken };
  }
  if (isCancelledResponse(response)) return { type: "cancelled" };
  return {
    type: "failed",
    message: isNoSavedCredentialFoundResponse(response)
      ? NO_GOOGLE_ACCOUNT_MESSAGE
      : GOOGLE_UNAVAILABLE_MESSAGE,
  };
};

export const useSocialSignIn = () => {
  const enterApp = useEnterApp();
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  /** Set at once, unlike state, so a double tap can't start two sign-ins. */
  const isRunning = useRef(false);

  const signInWithGoogle = async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    setMessage(null);
    setIsBusy(true);
    try {
      const result = await requestGoogleToken();
      if (result.type === "failed") setMessage(result.message);
      if (result.type === "token") {
        const session = await authApi.socialLogin({
          provider: "GOOGLE",
          idToken: result.idToken,
        });
        await enterApp(session, { isNewUser: session.isNewUser });
      }
    } catch (error) {
      if (!isCancellation(error)) setMessage(toGoogleMessage(error));
    } finally {
      isRunning.current = false;
      setIsBusy(false);
    }
  };

  return {
    /** A button that does nothing could get the app rejected by a store. */
    isGoogleShown: isGoogleConfigured || __DEV__,
    isAppleShown: Platform.OS === "ios" && __DEV__,
    isBusy,
    message,
    clearMessage: () => setMessage(null),
    signInWithGoogle,
    signInWithApple: () => setMessage(APPLE_NOT_CONNECTED_MESSAGE),
  };
};
