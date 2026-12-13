import { useMutation } from "@tanstack/react-query";

import { workoutPlanApi } from "@src/api";
import type {
  GenerateWorkoutPlanValues,
  WorkoutGenerationPreview,
} from "@repo/common";

export const useGenerateWorkoutPlan = () =>
  useMutation<WorkoutGenerationPreview, Error, GenerateWorkoutPlanValues>({
    mutationFn: workoutPlanApi.generate,
    retry: false,
  });
