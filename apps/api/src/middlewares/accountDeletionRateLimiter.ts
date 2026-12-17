import rateLimit from "express-rate-limit";
import { StatusCodes } from "http-status-codes";

import { env } from "../config/env";

/** Must be mounted after `authenticateToken`: the limit is per user. */
const accountDeletionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.sub ?? "unauthenticated",
  skip: () => env.runtimeEnv === "test",
  message: {
    success: false,
    message: "Too many attempts. Please try again later.",
    code: "RATE_LIMITED",
  },
  statusCode: StatusCodes.TOO_MANY_REQUESTS,
});

export default accountDeletionRateLimiter;
