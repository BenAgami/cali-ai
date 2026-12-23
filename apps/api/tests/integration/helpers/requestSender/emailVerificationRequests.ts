import type { Application } from "express";
import supertest from "supertest";

const BASE_PATH = "/api/auth/email-verification";

export const sendVerificationCode = async (app: Application, token: string) =>
  supertest(app).post(BASE_PATH).set("Authorization", `Bearer ${token}`);

export const confirmEmail = async (
  app: Application,
  token: string,
  code: string,
) =>
  supertest(app)
    .post(`${BASE_PATH}/confirm`)
    .set("Authorization", `Bearer ${token}`)
    .send({ code });

export const changeUnverifiedEmail = async (
  app: Application,
  token: string,
  email: string,
) =>
  supertest(app)
    .patch(`${BASE_PATH}/email`)
    .set("Authorization", `Bearer ${token}`)
    .send({ email });
