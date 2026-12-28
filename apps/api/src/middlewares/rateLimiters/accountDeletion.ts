import { createRateLimiter } from "./createRateLimiter";

/**
 * Must be mounted after authentication: the limit is per user. It leaves room
 * for a new code after wrong guesses have used up the first one, because the
 * code service already limits the guesses.
 */
const accountDeletionRateLimiter = createRateLimiter({
  limit: 15,
  keyGenerator: (req) => req.user?.sub ?? "unauthenticated",
  message: "Too many attempts. Please try again later.",
});

export default accountDeletionRateLimiter;
