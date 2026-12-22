import { createRateLimiter } from "./createRateLimiter";

const authRateLimiter = createRateLimiter({
  limit: 10,
  message: "Too many requests. Please try again later.",
});

export default authRateLimiter;
