import { createRateLimiter } from "./createRateLimiter";

/** Limits nonce requests per IP. Higher than sign-in, as cancels use one too. */
const nonceRateLimiter = createRateLimiter({
  limit: 30,
  message: "Too many requests. Please try again later.",
});

export default nonceRateLimiter;
