import { Router } from "express";
import z from "zod";

import {
  confirmPasswordResetSchema,
  requestPasswordResetSchema,
} from "@repo/common";

import {
  passwordResetConfirmationRateLimiter,
  passwordResetRepeatMarker,
  passwordResetRequestPerEmailRateLimiter,
  passwordResetRequestRateLimiter,
  passwordResetWrongCodeRateLimiter,
} from "../middlewares/rateLimiters";
import requireEmailQueue from "../middlewares/requireEmailQueue";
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
  passwordResetRequestPerEmailRateLimiter,
  requireEmailQueue,
  passwordResetRepeatMarker,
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
  passwordResetWrongCodeRateLimiter,
  confirmPasswordReset,
);

export default router;
