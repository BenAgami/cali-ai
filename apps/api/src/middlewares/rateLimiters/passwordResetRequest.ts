import { createRateLimiter } from "./createRateLimiter";

const passwordResetRequestRateLimiter = createRateLimiter({
  limit: 5,
  windowMs: 60 * 60 * 1000,
  message: "Too many requests. Please try again later.",
});

export default passwordResetRequestRateLimiter;
