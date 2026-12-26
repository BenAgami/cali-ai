import { createRateLimiter } from "./createRateLimiter";

const emailChangeRateLimiter = createRateLimiter({
  limit: 5,
  windowMs: 60 * 60 * 1000,
  message: "Too many requests. Please try again later.",
});

export default emailChangeRateLimiter;
