export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";
export const TOO_MANY_ATTEMPTS_MESSAGE =
  "Too many attempts. Please try again later.";

/** Rounds up, so the user is never told to come back too early. */
export const tooManyAttemptsMessage = (retryAfterSeconds?: number): string => {
  if (retryAfterSeconds === undefined) return TOO_MANY_ATTEMPTS_MESSAGE;
  const minutes = Math.ceil(retryAfterSeconds / 60);
  const [count, unit] =
    minutes < 60 ? [minutes, "minute"] : [Math.ceil(minutes / 60), "hour"];
  return `Too many attempts. Try again in ${count} ${unit}${count === 1 ? "" : "s"}.`;
};
