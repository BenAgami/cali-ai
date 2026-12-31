import type { Application } from "express";
import supertest from "supertest";

export const getMyUser = async (app: Application, token?: string) => {
  const request = supertest(app).get(`/api/users/me`);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const patchMyProfile = async (
  app: Application,
  body: Record<string, unknown>,
  token?: string,
) => {
  const request = supertest(app).patch("/api/users/me").send(body);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postAvatarUploadUrl = async (app: Application, token?: string) => {
  const request = supertest(app).post("/api/users/me/avatar-upload-url");

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postMyGoal = async (
  app: Application,
  body: Record<string, unknown>,
  token?: string,
) => {
  const request = supertest(app).post("/api/users/me/goals").send(body);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postMyBodyMetrics = async (
  app: Application,
  body: Record<string, unknown>,
  token?: string,
) => {
  const request = supertest(app).post("/api/users/me/body-metrics").send(body);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postMyAiConsent = async (
  app: Application,
  body: Record<string, unknown>,
  token?: string,
) => {
  const request = supertest(app).post("/api/users/me/ai-consent").send(body);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const deleteMyAiConsent = async (app: Application, token?: string) => {
  const request = supertest(app).delete("/api/users/me/ai-consent");

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postMyDeletionCode = async (app: Application, token?: string) => {
  const request = supertest(app).post("/api/users/me/deletion/code");

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postMyDeletion = async (
  app: Application,
  body: Record<string, unknown>,
  token?: string,
) => {
  const request = supertest(app).post("/api/users/me/deletion").send(body);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};

export const postMyUnderageDeletion = async (
  app: Application,
  body: Record<string, unknown>,
  token?: string,
) => {
  const request = supertest(app)
    .post("/api/users/me/deletion/underage")
    .send(body);

  if (token) {
    request.set("Authorization", `Bearer ${token}`);
  }

  return request;
};
