import type { Application } from "express";
import supertest from "supertest";

import type { ConfirmPasswordResetValues } from "@repo/common";

export const requestPasswordReset = async (app: Application, email: string) => {
  return supertest.agent(app).post("/api/auth/password-reset").send({ email });
};

export const confirmPasswordReset = async (
  app: Application,
  values: ConfirmPasswordResetValues,
) => {
  return supertest
    .agent(app)
    .post("/api/auth/password-reset/confirm")
    .send(values);
};
