import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { AiConsentStatus, UserProfile } from "@repo/common";

import { userApi, userKeys } from "@src/api";

const useAiConsentMutation = (request: () => Promise<AiConsentStatus>) => {
  const queryClient = useQueryClient();

  return useMutation<AiConsentStatus, Error, void>({
    mutationFn: request,
    onSuccess: async (consent) => {
      // A profile requested before the change would bring back the old value.
      await queryClient.cancelQueries({ queryKey: userKeys.me() });
      queryClient.setQueryData<UserProfile>(
        userKeys.me(),
        (profile) => profile && { ...profile, ...consent },
      );
      // The cancelled request may have carried other profile changes.
      void queryClient.invalidateQueries({ queryKey: userKeys.me() });
    },
    // The change may have been saved, with only the answer lost.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.me() });
    },
  });
};

export const useAcceptAiConsent = () =>
  useAiConsentMutation(userApi.acceptAiConsent);

export const useWithdrawAiConsent = () =>
  useAiConsentMutation(userApi.withdrawAiConsent);
