import rateLimit, {
  type Options,
  type RateLimitRequestHandler,
} from "express-rate-limit";
import { StatusCodes } from "http-status-codes";

import { env } from "../../config/env";

type RateLimiterOptions = Pick<Options, "limit"> &
  Partial<
    Pick<
      Options,
      | "keyGenerator"
      | "requestWasSuccessful"
      | "skipSuccessfulRequests"
      | "windowMs"
    >
  > & { message: string };

/** Each call has its own counter. Requests are counted per IP by default. */
export const createRateLimiter = ({
  message,
  ...options
}: RateLimiterOptions): RateLimitRequestHandler =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.runtimeEnv === "test",
    message: { success: false, message, code: "RATE_LIMITED" },
    statusCode: StatusCodes.TOO_MANY_REQUESTS,
    ...options,
  });
