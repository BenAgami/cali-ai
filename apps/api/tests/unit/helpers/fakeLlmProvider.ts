import type { LlmError } from "../../../src/lib/llm";
import type {
  WorkoutPlanRequest,
  WorkoutPlanResult,
} from "../../../src/lib/llm/types";

export type WorkoutPlanFakeStep = WorkoutPlanResult | LlmError | Error;

const nextStep = <T>(queue: (T | Error)[]) => {
  const next = queue.shift();
  if (!next) return Promise.reject(new Error("fake provider exhausted"));
  return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
};

type FakeLlmProviderSteps = {
  workoutPlanSteps?: WorkoutPlanFakeStep[];
};

export const createFakeLlmProvider = ({
  workoutPlanSteps = [],
}: FakeLlmProviderSteps) => {
  const workoutPlanQueue = [...workoutPlanSteps];
  const generateWorkoutPlan = vi.fn((_req: WorkoutPlanRequest) =>
    nextStep<WorkoutPlanResult>(workoutPlanQueue),
  );
  return { generateWorkoutPlan };
};
