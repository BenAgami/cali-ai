import { File } from "expo-file-system";

import {
  AI_CONSENT_VERSION,
  type AiConsentStatus,
  type BodyMetricInput,
  type DeleteAccountValues,
  type DeleteUnderageAccountValues,
  type SaveBodyMetricResponse,
  type UserProfile,
  type UpdateProfileValues,
  type UpsertGoalValues,
} from "@repo/common";

import { apiClient } from "../client";
import { USER_ROUTES } from "@src/constants/routes";

const DELETE_ACCOUNT_TIMEOUT_MS = 30_000;

export const userApi = {
  getMe: (): Promise<UserProfile> => apiClient.get<UserProfile>(USER_ROUTES.me),

  updateProfile: (data: UpdateProfileValues): Promise<UserProfile> =>
    apiClient.patch<UserProfile>(USER_ROUTES.me, data),

  getAvatarUploadUrl: (): Promise<{ uploadUrl: string; publicUrl: string }> =>
    apiClient.post<{ uploadUrl: string; publicUrl: string }>(
      USER_ROUTES.avatarUploadUrl,
      {},
    ),

  uploadAvatarToS3: async (
    uploadUrl: string,
    fileUri: string,
  ): Promise<void> => {
    const res = await fetch(uploadUrl, {
      method: "PUT",
      body: await new File(fileUri).bytes(),
      headers: { "Content-Type": "image/jpeg" },
    });
    if (!res.ok) throw new Error("Avatar upload failed");
  },

  upsertGoal: (data: UpsertGoalValues): Promise<void> =>
    apiClient.post(USER_ROUTES.goals, data),

  saveBodyMetrics: (data: BodyMetricInput): Promise<SaveBodyMetricResponse> =>
    apiClient.post<SaveBodyMetricResponse>(USER_ROUTES.bodyMetrics, data),

  acceptAiConsent: (): Promise<AiConsentStatus> =>
    apiClient.post<AiConsentStatus>(USER_ROUTES.aiConsent, {
      version: AI_CONSENT_VERSION,
    }),

  withdrawAiConsent: (): Promise<AiConsentStatus> =>
    apiClient.delete<AiConsentStatus>(USER_ROUTES.aiConsent),

  sendDeletionCode: (): Promise<void> =>
    apiClient.post(USER_ROUTES.deletionCode, {}),

  deleteAccount: (data: DeleteAccountValues): Promise<void> =>
    apiClient.post(USER_ROUTES.deletion, data, {
      timeoutMs: DELETE_ACCOUNT_TIMEOUT_MS,
    }),

  deleteUnderageAccount: (data: DeleteUnderageAccountValues): Promise<void> =>
    apiClient.post(USER_ROUTES.underageDeletion, data, {
      timeoutMs: DELETE_ACCOUNT_TIMEOUT_MS,
    }),
};
