import type {
  AuthNonce,
  AuthSession,
  ChangeEmailResponse,
  ChangeEmailValues,
  ConfirmEmailValues,
  ConfirmPasswordResetValues,
  LoginValues,
  RegisterValues,
  RequestPasswordResetValues,
  SocialLoginSession,
  SocialLoginValues,
} from "@repo/common";

import { tokenStore } from "../tokenStore";
import { apiClient } from "../client";
import { AUTH_ROUTES } from "@src/constants/routes";

export const authApi = {
  login: (data: LoginValues): Promise<AuthSession> =>
    apiClient.post<AuthSession>(AUTH_ROUTES.login, data),

  register: (data: RegisterValues): Promise<AuthSession> =>
    apiClient.post<AuthSession>(AUTH_ROUTES.register, data),

  createNonce: (): Promise<AuthNonce> =>
    apiClient.post<AuthNonce>(AUTH_ROUTES.nonce, {}),

  /** The token carries a nonce that works once, so it is never sent again. */
  socialLogin: (data: SocialLoginValues): Promise<SocialLoginSession> =>
    apiClient.post<SocialLoginSession>(AUTH_ROUTES.social, data, {
      shouldUseSession: false,
    }),

  sendEmailVerificationCode: (): Promise<void> =>
    apiClient.post<void>(AUTH_ROUTES.emailVerification, {}),

  confirmEmail: (data: ConfirmEmailValues): Promise<AuthSession> =>
    apiClient.post<AuthSession>(AUTH_ROUTES.confirmEmail, data),

  changeUnverifiedEmail: (
    data: ChangeEmailValues,
  ): Promise<ChangeEmailResponse> =>
    apiClient.patch<ChangeEmailResponse>(
      AUTH_ROUTES.changeUnverifiedEmail,
      data,
    ),

  requestPasswordReset: (data: RequestPasswordResetValues): Promise<void> =>
    apiClient.post<void>(AUTH_ROUTES.passwordReset, data),

  confirmPasswordReset: (
    data: ConfirmPasswordResetValues,
  ): Promise<AuthSession> =>
    apiClient.post<AuthSession>(AUTH_ROUTES.confirmPasswordReset, data),

  logout: async (): Promise<void> => {
    const refreshToken = await tokenStore.getRefreshToken();
    if (refreshToken) {
      await apiClient.post<void>(AUTH_ROUTES.logout, { refreshToken });
    }
  },
};
