import { OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";

import { registry } from "./registry";

import "./paths/health";
import "./paths/auth";
import "./paths/users";
import "./paths/workoutPlans";
import "./paths/exercises";
import "./paths/recordedSets";
import "./paths/recordedSetAnalysis";

registry.registerComponent("securitySchemes", "BearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

export const spec = new OpenApiGeneratorV31(
  registry.definitions,
).generateDocument({
  openapi: "3.1.0",
  info: {
    title: "Cali AI API",
    version: "0.5.1",
    description:
      "REST API for Cali AI — AI-powered calisthenics form feedback.\n\nAuthenticate via the `/auth/login` endpoint to obtain a Bearer token, then include it as `Authorization: Bearer <token>` on all protected routes. Until the user verifies their email, those routes return 403 with the code `EMAIL_NOT_VERIFIED`, except `GET /users/me`, `POST /users/me/deletion` and the `/auth/email-verification` routes.",
  },
  servers: [{ url: "/api" }],
});
