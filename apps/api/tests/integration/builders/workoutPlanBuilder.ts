import type { WorkoutExerciseInput } from "@repo/common";

export type WorkoutExerciseDto = WorkoutExerciseInput;

export interface WorkoutPlanDto {
  name?: string;
  exercises?: WorkoutExerciseDto[];
}

export class WorkoutPlanBuilder {
  private workoutPlan: WorkoutPlanDto;

  constructor() {
    this.workoutPlan = {
      name: "Push Day",
      exercises: [{ exerciseId: 0, sets: 3, reps: 10, restSecs: 60 }],
    };
  }

  setName(name?: string): WorkoutPlanBuilder {
    this.workoutPlan.name = name;
    return this;
  }

  setExercises(exercises: WorkoutExerciseDto[]): WorkoutPlanBuilder {
    this.workoutPlan.exercises = exercises;
    return this;
  }

  build(): WorkoutPlanDto {
    return {
      ...this.workoutPlan,
      exercises: this.workoutPlan.exercises
        ? [...this.workoutPlan.exercises]
        : undefined,
    };
  }
}
