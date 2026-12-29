import { useCallback, useState } from "react";
import { Platform } from "react-native";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import {
  GoogleOneTapSignIn,
  isErrorWithCode,
  isSuccessResponse,
} from "react-native-nitro-google-signin";
import type { AuthNonce, SocialLoginValues } from "@repo/common";

import { authApi } from "@src/api";
import { buildApiUrl } from "@src/api/client";
import { GENERIC_ERROR_MESSAGE } from "@src/constants/messages";
import { AUTH_ROUTES } from "@src/constants/routes";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID as
  | string
  | undefined;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID as
  | string
  | undefined;

type NonceMatch = "unchanged" | "hashed (SHA-256)" | "different" | "missing";

type NonceCheckResult = {
  sentNonce: string;
  tokenNonce: string | null;
  nonceMatch: NonceMatch;
  audience: string;
  status: number;
  errorCode: string | null;
  message: string | null;
};

type TokenClaims = { nonce?: string; aud?: string };

/** Reads the payload for display only. It doesn't verify the token. */
const decodeClaims = (idToken: string): TokenClaims => {
  const payload = idToken.split(".")[1] ?? "";
  const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  return JSON.parse(atob(base64 + padding)) as TokenClaims;
};

const compareNonces = async (
  sentNonce: string,
  tokenNonce: string | undefined,
): Promise<NonceMatch> => {
  if (!tokenNonce) return "missing";
  if (tokenNonce === sentNonce) return "unchanged";
  const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, sentNonce);
  return tokenNonce.toLowerCase() === hash ? "hashed (SHA-256)" : "different";
};

/**
 * Skips `apiClient`, which answers a 401 by refreshing the current session and
 * sending the used nonce again. The returned session is dropped.
 */
const postIdToken = async (idToken: string) => {
  const body: SocialLoginValues = { provider: "GOOGLE", idToken };
  const res = await fetch(buildApiUrl(AUTH_ROUTES.social), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { code?: string; message?: string };
  return {
    status: res.status,
    errorCode: json.code ?? null,
    message: json.message ?? null,
  };
};

const toMessage = (error: unknown): string => {
  if (isErrorWithCode(error)) return `${error.code}: ${error.message}`;
  return error instanceof Error ? error.message : GENERIC_ERROR_MESSAGE;
};

export const useGoogleNonceCheck = () => {
  const [isBusy, setIsBusy] = useState(false);
  const [result, setResult] = useState<NonceCheckResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const run = useCallback(async () => {
    setResult(null);
    setErrorMessage(null);
    if (!WEB_CLIENT_ID) {
      setErrorMessage("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set in .env");
      return;
    }
    if (Platform.OS === "ios" && !IOS_CLIENT_ID) {
      setErrorMessage("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is not set in .env");
      return;
    }

    setIsBusy(true);
    try {
      const { nonce }: AuthNonce = await authApi.createNonce();
      GoogleOneTapSignIn.configure({
        webClientId: WEB_CLIENT_ID,
        iosClientId: IOS_CLIENT_ID,
        nonce,
      });
      const response = await GoogleOneTapSignIn.presentExplicitSignIn();
      if (!isSuccessResponse(response)) {
        setErrorMessage(`Google sign-in ended with: ${response.type}`);
        return;
      }

      const { idToken } = response.data;
      const claims = decodeClaims(idToken);
      const nonceMatch = await compareNonces(nonce, claims.nonce);
      setResult({
        sentNonce: nonce,
        tokenNonce: claims.nonce ?? null,
        nonceMatch,
        audience: claims.aud ?? "-",
        ...(await postIdToken(idToken)),
      });
    } catch (error) {
      setErrorMessage(toMessage(error));
    } finally {
      setIsBusy(false);
    }
  }, []);

  return { isBusy, result, errorMessage, run };
};
