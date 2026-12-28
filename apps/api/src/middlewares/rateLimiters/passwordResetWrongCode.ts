import ms from "ms";

import { API_ERROR_CODES } from "@repo/common";

import { env } from "../../config/env";
import { createRateLimiter } from "./createRateLimiter";
import { ipAndEmailKey } from "./ipAndEmailKey";

/**
 * Counts only rejected codes. The limit is below `EMAIL_CODE_MAX_ATTEMPTS`, so
 * one IP can't stop a code from working within a single window. The window is as
 * long as a code lives, so a code requested during a block outlasts it.
 */
const passwordResetWrongCodeRateLimiter = createRateLimiter({
  limit: 4,
  windowMs: ms(env.emailCode.ttl),
  keyGenerator: ipAndEmailKey,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) =>
    res.locals.errorCode !== API_ERROR_CODES.INVALID_EMAIL_CODE,
  message: "Too many wrong codes. Please try again later.",
});

export default passwordResetWrongCodeRateLimiter;
