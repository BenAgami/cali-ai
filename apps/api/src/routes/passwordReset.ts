import { Router } from "express";
import z from "zod";

import {
  confirmPasswordResetSchema,
  requestPasswordResetSchema,
} from "@repo/common";

import {
  passwordResetConfirmationRateLimiter,
  passwordResetRequestRateLimiter,
} from "../middlewares/rateLimiters";
import validateSchema from "../middlewares/validateSchema";

import {
  confirmPasswordReset,
  requestPasswordReset,
} from "../controllers/passwordReset";

const router: Router = Router();

/**
 * POST /
 * Send a password reset code, if the account exists
 */
router.post(
  "/",
  passwordResetRequestRateLimiter,
  validateSchema(z.object({ body: requestPasswordResetSchema })),
  requestPasswordReset,
);

/**
 * POST /confirm
 * Set a new password with a code
 */
router.post(
  "/confirm",
  passwordResetConfirmationRateLimiter,
  validateSchema(z.object({ body: confirmPasswordResetSchema })),
  confirmPasswordReset,
);

export default router;
