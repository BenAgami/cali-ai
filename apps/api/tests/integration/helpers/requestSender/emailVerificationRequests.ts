import type { Application } from "express";
import supertest from "supertest";

export const sendVerificationCode = async (app: Application, token: string) => {
  return supertest
    .agent(app)
    .post("/api/auth/email-verification")
    .set("Authorization", `Bearer ${token}`);
};

export const confirmEmail = async (
  app: Application,
  token: string,
  code: string,
) => {
  return supertest
    .agent(app)
    .post("/api/auth/email-verification/confirm")
    .set("Authorization", `Bearer ${token}`)
    .send({ code });
};

export const changeUnverifiedEmail = async (
  app: Application,
  token: string,
  email: string,
) => {
  return supertest
    .agent(app)
    .patch("/api/auth/email-verification/email")
    .set("Authorization", `Bearer ${token}`)
    .send({ email });
};
