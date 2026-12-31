/** Machine-readable `code` values on API errors that clients branch on. */
export const API_ERROR_CODES = {
  ACCOUNT_EXISTS: "ACCOUNT_EXISTS",
  ANALYSIS_FAILED: "ANALYSIS_FAILED",
  BELOW_MINIMUM_AGE: "BELOW_MINIMUM_AGE",
  DAILY_ANALYSIS_LIMIT_REACHED: "DAILY_ANALYSIS_LIMIT_REACHED",
  DAILY_RETRY_LIMIT_REACHED: "DAILY_RETRY_LIMIT_REACHED",
  EMAIL_ALREADY_VERIFIED: "EMAIL_ALREADY_VERIFIED",
  EMAIL_CODE_COOLDOWN: "EMAIL_CODE_COOLDOWN",
  EMAIL_CODE_DAILY_LIMIT_REACHED: "EMAIL_CODE_DAILY_LIMIT_REACHED",
  EMAIL_NOT_VERIFIED: "EMAIL_NOT_VERIFIED",
  EMAIL_REQUIRED: "EMAIL_REQUIRED",
  EMAIL_TAKEN: "EMAIL_TAKEN",
  INVALID_EMAIL_CODE: "INVALID_EMAIL_CODE",
  PASSWORD_UNCHANGED: "PASSWORD_UNCHANGED",
  WORKOUT_RUN_COMPLETED: "WORKOUT_RUN_COMPLETED",
} as const;

/** The analysis caps' user-facing text, sent by the API and shown by the app. */
export const ANALYSIS_LIMIT_MESSAGES = {
  dailyAnalysis:
    "You've reached today's limit for form analysis. Try again tomorrow.",
  dailyRetry:
    "You've reached today's limit for analysis retries. Try again tomorrow.",
} as const;
