import {
  buildWorkoutPlanPrompt,
  WORKOUT_PLAN_PROMPT_VERSION,
  type WorkoutPlanPromptInput,
} from "../../../src/prompts/workoutPlanPrompt";

const makeInput = (
  overrides: Partial<WorkoutPlanPromptInput> = {},
): WorkoutPlanPromptInput => ({
  experienceLevel: "INTERMEDIATE",
  goal: { goalType: "SKILL", title: "Do a muscle-up" },
  heightCm: 180,
  weightKg: 75,
  age: null,
  sex: null,
  goalText: "SECRET-GOAL-TEXT build upper body strength",
  catalog: [
    { code: "push-up", displayName: "Push-up", exerciseType: "DYNAMIC" },
    { code: "plank", displayName: "Plank", exerciseType: "STATIC_HOLD" },
  ],
  ...overrides,
});

describe("buildWorkoutPlanPrompt", () => {
  it("exposes the prompt version", () => {
    expect(WORKOUT_PLAN_PROMPT_VERSION).toBe("workout-plan-v2");
  });

  it("lists every catalog entry in the system prompt", () => {
    const { system } = buildWorkoutPlanPrompt(makeInput());

    expect(system).toContain("push-up | Push-up | DYNAMIC");
    expect(system).toContain("plank | Plank | STATIC_HOLD");
    expect(system).toContain("Use only these codes");
  });

  it("includes the level rules and exercise count", () => {
    const { system } = buildWorkoutPlanPrompt(makeInput());

    expect(system).toContain("3 to 6 exercises");
    expect(system).toContain("BEGINNER: sets 2-3");
    expect(system).toContain("ADVANCED: sets 3-5");
  });

  it("keeps goal text out of the system prompt", () => {
    const { system } = buildWorkoutPlanPrompt(makeInput());

    expect(system).not.toContain("SECRET-GOAL-TEXT");
  });

  it("carries profile context and wrapped goal text in the user turn", () => {
    const { user } = buildWorkoutPlanPrompt(makeInput());

    expect(user).toContain(
      "<goal>SECRET-GOAL-TEXT build upper body strength</goal>",
    );
    expect(user).toContain("INTERMEDIATE");
    expect(user).toContain("Do a muscle-up");
    expect(user).toContain("SKILL");
    expect(user).toContain("Height: 180 cm");
    expect(user).toContain("Weight: 75 kg");
  });

  it("adds retry feedback only when previous issues are given", () => {
    const withIssues = buildWorkoutPlanPrompt(
      makeInput({ previousIssues: ["Unknown exercise code: handstand"] }),
    );
    const without = buildWorkoutPlanPrompt(makeInput());
    const empty = buildWorkoutPlanPrompt(makeInput({ previousIssues: [] }));

    expect(withIssues.user).toContain("Your previous plan was rejected");
    expect(withIssues.user).toContain("- Unknown exercise code: handstand");
    expect(without.user).not.toContain("Your previous plan was rejected");
    expect(empty.user).not.toContain("Your previous plan was rejected");
  });

  it("sends the age and sex when they are saved", () => {
    const { system, user } = buildWorkoutPlanPrompt(
      makeInput({ age: 34, sex: "FEMALE" }),
    );

    expect(user).toContain("Age: 34");
    expect(user).toContain("Sex: FEMALE");
    expect(system).toContain(
      "Decide yourself how the user's age should affect volume and rest",
    );
    expect(system).toContain("Sex only lightly adjusts volume");
    expect(system).toContain("never overrides the experience level");
  });

  it.each([
    ["age", makeInput({ sex: "MALE" }), /\bage\b/i],
    ["sex", makeInput({ age: 70 }), /\bsex\b/i],
  ])("never mentions a missing %s", (_label, input, word) => {
    const { system, user } = buildWorkoutPlanPrompt(input);

    expect(system).not.toMatch(word);
    expect(user).not.toMatch(word);
  });
});
