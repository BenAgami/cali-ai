import { Router } from "express";
import z from "zod";

import {
  aiConsentSchema,
  bodyMetricInputSchema,
  deleteAccountSchema,
  deleteUnderageAccountSchema,
  updateProfileSchema,
  upsertGoalSchema,
} from "@repo/common";

import { accountDeletionRateLimiter } from "../middlewares/rateLimiters";
import validateSchema from "../middlewares/validateSchema";
import {
  authenticateAllowingUnverified,
  authenticateToken,
} from "../middlewares/auth";

import {
  getMyUser,
  updateMyProfile,
  getAvatarUploadUrl,
  createMyGoal,
  saveMyBodyMetrics,
  recordMyAiConsent,
  withdrawMyAiConsent,
  sendAccountDeletionCode,
  deleteMyAccount,
  deleteMyUnderageAccount,
} from "../controllers/user";

const router: Router = Router();

/**
 * GET /me
 * Get current authenticated user's profile
 */
router.get("/me", authenticateAllowingUnverified, getMyUser);

/**
 * PATCH /me
 * Update current authenticated user's profile
 */
router.patch(
  "/me",
  authenticateToken,
  validateSchema(z.object({ body: updateProfileSchema })),
  updateMyProfile,
);

/**
 * POST /me/avatar-upload-url
 * Get presigned URL for avatar upload
 */
router.post("/me/avatar-upload-url", authenticateToken, getAvatarUploadUrl);

/**
 * POST /me/goals
 * Create a goal for the current authenticated user
 */
router.post(
  "/me/goals",
  authenticateToken,
  validateSchema(z.object({ body: upsertGoalSchema })),
  createMyGoal,
);

/**
 * POST /me/body-metrics
 * Save height, weight or both (new row only when changed)
 */
router.post(
  "/me/body-metrics",
  authenticateToken,
  validateSchema(z.object({ body: bodyMetricInputSchema })),
  saveMyBodyMetrics,
);

/**
 * POST /me/ai-consent
 * Record acceptance of the AI privacy notice
 */
router.post(
  "/me/ai-consent",
  authenticateToken,
  validateSchema(z.object({ body: aiConsentSchema })),
  recordMyAiConsent,
);

/**
 * DELETE /me/ai-consent
 * Withdraw acceptance of the AI privacy notice
 */
router.delete("/me/ai-consent", authenticateToken, withdrawMyAiConsent);

/**
 * POST /me/deletion/code
 * Email a code that confirms deleting the account
 */
router.post(
  "/me/deletion/code",
  authenticateAllowingUnverified,
  sendAccountDeletionCode,
);

/**
 * POST /me/deletion
 * Permanently delete the current user's account (a POST because it has a body)
 */
router.post(
  "/me/deletion",
  authenticateAllowingUnverified,
  accountDeletionRateLimiter,
  validateSchema(z.object({ body: deleteAccountSchema })),
  deleteMyAccount,
);

/**
 * POST /me/deletion/underage
 * Delete a new account without a code, for a person below the minimum age
 */
router.post(
  "/me/deletion/underage",
  authenticateToken,
  accountDeletionRateLimiter,
  validateSchema(z.object({ body: deleteUnderageAccountSchema })),
  deleteMyUnderageAccount,
);

export default router;
