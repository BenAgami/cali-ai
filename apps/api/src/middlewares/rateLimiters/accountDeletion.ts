import { createRateLimiter } from "./createRateLimiter";

/** Must be mounted after authentication: the limit is per user. */
const accountDeletionRateLimiter = createRateLimiter({
  limit: 10,
  keyGenerator: (req) => req.user?.sub ?? "unauthenticated",
  message: "Too many attempts. Please try again later.",
});

export default accountDeletionRateLimiter;
