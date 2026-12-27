import { Router } from "express";
import z from "zod";

import { changeEmailSchema, confirmEmailSchema } from "@repo/common";

import { authenticateAllowingUnverified } from "../middlewares/auth";
import {
  emailChangeRateLimiter,
  emailConfirmationRateLimiter,
} from "../middlewares/rateLimiters";
import validateSchema from "../middlewares/validateSchema";

import {
  changeUnverifiedEmail,
  confirmEmail,
  sendEmailVerificationCode,
} from "../controllers/emailVerification";

const router: Router = Router();

/**
 * POST /
 * Send a verification code to the current email
 */
router.post("/", authenticateAllowingUnverified, sendEmailVerificationCode);

/**
 * POST /confirm
 * Verify the email with a code
 */
router.post(
  "/confirm",
  emailConfirmationRateLimiter,
  authenticateAllowingUnverified,
  validateSchema(z.object({ body: confirmEmailSchema })),
  confirmEmail,
);

/**
 * PATCH /email
 * Change the email before it is verified
 */
router.patch(
  "/email",
  emailChangeRateLimiter,
  authenticateAllowingUnverified,
  validateSchema(z.object({ body: changeEmailSchema })),
  changeUnverifiedEmail,
);

export default router;
