import { createRateLimiter } from "./createRateLimiter";

/** Requests that can't have sent a code are uncounted once they are answered. */
const passwordResetRequestRateLimiter = createRateLimiter({
  limit: 5,
  windowMs: 60 * 60 * 1000,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.locals.isCodeSkipped === true,
  message: "Too many requests. Please try again later.",
});

export default passwordResetRequestRateLimiter;
