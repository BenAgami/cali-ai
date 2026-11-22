import type { LlmError } from "../../../src/lib/llm";
import type {
  FormFeedbackRequest,
  FormFeedbackResult,
  WorkoutPlanRequest,
  WorkoutPlanResult,
} from "../../../src/lib/llm/types";

export type WorkoutPlanFakeStep = WorkoutPlanResult | LlmError | Error;
export type FormFeedbackFakeStep = FormFeedbackResult | LlmError | Error;

const nextStep = <T>(queue: (T | Error)[]) => {
  const next = queue.shift();
  if (!next) return Promise.reject(new Error("fake provider exhausted"));
  return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
};

type FakeLlmProviderSteps = {
  workoutPlanSteps?: WorkoutPlanFakeStep[];
  formFeedbackSteps?: FormFeedbackFakeStep[];
};

export const createFakeLlmProvider = ({
  workoutPlanSteps = [],
  formFeedbackSteps = [],
}: FakeLlmProviderSteps) => {
  const workoutPlanQueue = [...workoutPlanSteps];
  const formFeedbackQueue = [...formFeedbackSteps];
  const generateWorkoutPlan = vi.fn((_req: WorkoutPlanRequest) =>
    nextStep<WorkoutPlanResult>(workoutPlanQueue),
  );
  const generateFormFeedback = vi.fn((_req: FormFeedbackRequest) =>
    nextStep<FormFeedbackResult>(formFeedbackQueue),
  );
  return { generateWorkoutPlan, generateFormFeedback };
};
