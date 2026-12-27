import { createRateLimiter } from "./createRateLimiter";

const passwordResetConfirmationRateLimiter = createRateLimiter({
  limit: 10,
  message: "Too many attempts. Please try again later.",
});

export default passwordResetConfirmationRateLimiter;
