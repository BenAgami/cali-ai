import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { Sex, UserProfile } from "@repo/common";

import { userApi, userKeys } from "@src/api";

export type BirthDateAndSex = { birthDate: string; sex: Sex | null };

export const useSaveBirthDateAndSex = () => {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, BirthDateAndSex>({
    mutationFn: userApi.updateProfile,
    onSuccess: async (_response, answers) => {
      // A profile without a birth date would open About you again.
      await queryClient.cancelQueries({ queryKey: userKeys.me() });
      queryClient.setQueryData<UserProfile>(
        userKeys.me(),
        (profile) => profile && { ...profile, ...answers },
      );
      void queryClient.invalidateQueries({ queryKey: userKeys.me() });
    },
  });
};
