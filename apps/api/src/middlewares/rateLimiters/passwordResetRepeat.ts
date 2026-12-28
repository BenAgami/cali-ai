import rateLimit from "express-rate-limit";
import ms from "ms";

import { env } from "../../config/env";
import { ipAndEmailKey } from "./ipAndEmailKey";

/**
 * Marks a request that repeats an earlier one within the resend cooldown. It
 * gets the usual answer, but no code is sent and the request limits don't count
 * it. It must run after those limiters, so that a blocked request can't make
 * the next one free.
 */
const passwordResetRepeatMarker = rateLimit({
  limit: 1,
  windowMs: ms(env.emailCode.resendCooldown),
  keyGenerator: ipAndEmailKey,
  standardHeaders: false,
  legacyHeaders: false,
  skip: () => env.runtimeEnv === "test",
  handler: (_req, res, next) => {
    res.locals.isCodeSkipped = true;
    next();
  },
});

export default passwordResetRepeatMarker;
