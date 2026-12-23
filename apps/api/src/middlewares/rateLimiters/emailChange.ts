import { createRateLimiter } from "./createRateLimiter";

const emailChangeRateLimiter = createRateLimiter({
  limit: 10,
  message: "Too many requests. Please try again later.",
});

export default emailChangeRateLimiter;
