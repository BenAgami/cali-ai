import type { Application } from "express";
import supertest from "supertest";

import type {
  LoginValues,
  RegisterValues,
  RefreshTokenValues,
  LogoutValues,
  SocialLoginValues,
} from "@repo/common";
import { getPrismaClient } from "@repo/db";

import generateJwtToken from "../../../../src/utils/generateJwtToken";

export const registerUser = async (
  app: Application,
  userRegisterData: Partial<RegisterValues>,
) => {
  return supertest
    .agent(app)
    .post("/api/auth/register")
    .set("Content-Type", "application/json")
    .send(userRegisterData);
};

/** Registers a user, verifies them and puts a verified token in the response. */
export const registerVerifiedUser = async (
  app: Application,
  userRegisterData: Partial<RegisterValues>,
) => {
  const response = await registerUser(app, userRegisterData);
  const { id, uuid, role } = response.body.data.user;

  await getPrismaClient().user.update({
    where: { id },
    data: { emailVerifiedAt: new Date() },
  });
  response.body.data.token = generateJwtToken({
    uuid,
    role,
    isEmailVerified: true,
    sessionVersion: 0,
  });

  return response;
};

export const loginUser = async (
  app: Application,
  userLoginData: Partial<LoginValues>,
) => {
  return supertest
    .agent(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send(userLoginData);
};

export const refreshToken = async (
  app: Application,
  refreshTokenValue: RefreshTokenValues["refreshToken"],
) => {
  return supertest
    .agent(app)
    .post("/api/auth/refresh")
    .set("Content-Type", "application/json")
    .send({ refreshToken: refreshTokenValue });
};

export const logoutUser = async (
  app: Application,
  refreshTokenValue: LogoutValues["refreshToken"],
) => {
  return supertest
    .agent(app)
    .post("/api/auth/logout")
    .set("Content-Type", "application/json")
    .send({ refreshToken: refreshTokenValue });
};

export const createNonce = async (app: Application) => {
  return supertest.agent(app).post("/api/auth/nonce");
};

export const socialLogin = async (
  app: Application,
  credential: Partial<SocialLoginValues>,
) => {
  return supertest
    .agent(app)
    .post("/api/auth/social")
    .set("Content-Type", "application/json")
    .send(credential);
};
