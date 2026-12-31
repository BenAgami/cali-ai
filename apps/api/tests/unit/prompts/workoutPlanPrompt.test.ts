import {
  buildWorkoutPlanPrompt,
  getAgeLimits,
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
    expect(system).toContain("Never comment on the user's age");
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

  it("puts only the limits for the user's age in the system prompt", () => {
    const { system } = buildWorkoutPlanPrompt(makeInput({ age: 70 }));

    expect(system).toContain(
      "at most 3 sets, 12 reps and 30 s holds per exercise, and at least 90 s rest",
    );
    expect(system.match(/Age limits/g)).toHaveLength(1);
  });

  it("adds no age limits when the level alone decides", () => {
    const { system } = buildWorkoutPlanPrompt(makeInput({ age: 34 }));

    expect(system).not.toContain("Age limits");
  });
});

describe("getAgeLimits", () => {
  it.each([
    [16, 3, 60],
    [17, 3, 60],
    [50, 4, 75],
    [64, 4, 75],
    [65, 3, 90],
    [99, 3, 90],
  ])("limits age %i to %i sets with %i s rest", (age, maxSets, minRestSecs) => {
    expect(getAgeLimits(age)).toMatchObject({ maxSets, minRestSecs });
  });

  it.each([null, 18, 49])("has no limits for %s", (age) => {
    expect(getAgeLimits(age)).toBeNull();
  });
});
