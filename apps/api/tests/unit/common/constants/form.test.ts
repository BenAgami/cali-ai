import { isFormAnalysisExercise } from "@repo/common";

describe("isFormAnalysisExercise", () => {
  it("accepts supported codes only, case-sensitively", () => {
    expect(isFormAnalysisExercise("push_up")).toBe(true);
    expect(isFormAnalysisExercise("plank")).toBe(false);
    expect(isFormAnalysisExercise("Push_Up")).toBe(false);
  });
});
