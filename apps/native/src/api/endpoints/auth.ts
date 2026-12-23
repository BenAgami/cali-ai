import type {
  AuthSession,
  ChangeEmailResponse,
  ChangeEmailValues,
  ConfirmEmailValues,
  LoginValues,
  RegisterValues,
} from "@repo/common";

import { tokenStore } from "../tokenStore";
import { apiClient } from "../client";
import { AUTH_ROUTES } from "@src/constants/routes";

export const authApi = {
  login: (data: LoginValues): Promise<AuthSession> =>
    apiClient.post<AuthSession>(AUTH_ROUTES.login, data),

  register: (data: RegisterValues): Promise<AuthSession> =>
    apiClient.post<AuthSession>(AUTH_ROUTES.register, data),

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

  logout: async (): Promise<void> => {
    const refreshToken = await tokenStore.getRefreshToken();
    if (refreshToken) {
      await apiClient.post<void>(AUTH_ROUTES.logout, { refreshToken });
    }
  },
};
