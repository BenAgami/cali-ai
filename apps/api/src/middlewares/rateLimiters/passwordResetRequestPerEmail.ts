import { createRateLimiter } from "./createRateLimiter";
import { ipAndEmailKey } from "./ipAndEmailKey";

/**
 * Stops one IP from using up an account's daily codes. It counts unknown emails
 * too, so it doesn't reveal which ones have an account. Requests that can't have
 * sent a code are uncounted once they are answered.
 */
const passwordResetRequestPerEmailRateLimiter = createRateLimiter({
  limit: 4,
  windowMs: 24 * 60 * 60 * 1000,
  keyGenerator: ipAndEmailKey,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.locals.isCodeSkipped === true,
  message: "Too many codes requested for this email. Please try again later.",
});

export default passwordResetRequestPerEmailRateLimiter;
