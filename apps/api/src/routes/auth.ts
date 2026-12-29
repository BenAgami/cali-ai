import { Router } from "express";
import z from "zod";

import {
  loginSchema,
  registerSchema,
  refreshTokenSchema,
  logoutSchema,
  socialLoginSchema,
} from "@repo/common";

import validateSchema from "../middlewares/validateSchema";
import { authRateLimiter, nonceRateLimiter } from "../middlewares/rateLimiters";

import {
  registerUser,
  loginUser,
  refreshUserToken,
  logoutUser,
  createAuthNonce,
  socialLoginUser,
} from "../controllers/auth";

const router: Router = Router();

router.post(
  "/register",
  authRateLimiter,
  validateSchema(z.object({ body: registerSchema })),
  registerUser,
);

router.post(
  "/login",
  authRateLimiter,
  validateSchema(z.object({ body: loginSchema })),
  loginUser,
);

router.post("/nonce", nonceRateLimiter, createAuthNonce);

router.post(
  "/social",
  authRateLimiter,
  validateSchema(z.object({ body: socialLoginSchema })),
  socialLoginUser,
);

router.post(
  "/refresh",
  validateSchema(z.object({ body: refreshTokenSchema })),
  refreshUserToken,
);

router.post(
  "/logout",
  validateSchema(z.object({ body: logoutSchema })),
  logoutUser,
);

export default router;
