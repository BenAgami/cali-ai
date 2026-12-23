import { createRateLimiter } from "./createRateLimiter";

const emailConfirmationRateLimiter = createRateLimiter({
  limit: 20,
  message: "Too many attempts. Please try again later.",
});

export default emailConfirmationRateLimiter;
