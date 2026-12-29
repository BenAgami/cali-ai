import { z } from "zod";
import ms, { type StringValue } from "ms";

import { getZodErrorMessage } from "../utils/zodErrorMessage";

const durationString = () =>
  z.custom<StringValue>(
    (val) => typeof val === "string" && ms(val as StringValue) !== undefined,
    { message: "Must be a valid duration string (e.g. '15m', '7d')" },
  );

const ANALYSIS_COMPUTE_MARGIN_MS = 15_000;
const ANALYSIS_MAX_PROCESSING_MS = 180_000;

const EMAIL_CODE_MIN_TTL = "5m";
const EMAIL_CODE_MAX_TTL = "1h";
const EMAIL_CODE_MIN_RESEND_COOLDOWN = "30s";

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.coerce.number().default(3000),
    SERVICE_NAME: z.enum(["api", "worker"]).default("api"),
    LOG_LEVEL: z
      .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
      .optional(),
    DATABASE_URL: z.url(),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: durationString().default("15m" as StringValue),
    REFRESH_TOKEN_EXPIRES_IN: durationString().default("7d" as StringValue),
    REDIS_URL: z.string().default("redis://localhost:6379"),
    CORS_ALLOWED_ORIGINS: z.string().default("http://localhost:8081"),
    GOOGLE_CLIENT_IDS: z
      .string()
      .default("")
      .transform((v) =>
        v
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    R2_ACCOUNT_ID: z.string().min(1),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET_NAME: z.string().min(1),
    R2_PUBLIC_DOMAIN: z
      .string()
      .min(1)
      .transform((v) => v.replace(/^https?:\/\//, "")),
    ANALYSIS_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(5).default(3),
    ANALYSIS_BACKOFF_DELAY_MS: z.coerce.number().int().min(0).default(2000),
    ANALYSIS_STUCK_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(10000)
      .default(150000),
    ANALYSIS_REAPER_INTERVAL_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15000),
    ANALYSIS_PENDING_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(60000)
      .default(3600000),
    ANTHROPIC_API_KEY: z.string().min(1).optional(),
    LLM_MODEL_PRIMARY: z.string().min(1).default("claude-sonnet-5-5"),
    LLM_MODEL_FALLBACK: z.string().min(1).default("claude-sonnet-5-5"),
    LLM_EFFORT_PRIMARY: z.enum(["low", "medium", "high"]).default("medium"),
    LLM_EFFORT_FALLBACK: z.enum(["low", "medium", "high"]).default("high"),
    LLM_PRIMARY_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),
    LLM_FALLBACK_TIMEOUT_MS: z.coerce.number().int().min(1000).default(25000),
    LLM_MAX_TOKENS: z.coerce.number().int().min(256).max(8192).default(2000),
    AI_GENERATION_DAILY_CAP: z.coerce.number().int().min(1).max(20).default(10),
    AI_GENERATION_DEADLINE_MS: z.coerce.number().int().min(5000).default(60000),
    FORM_ANALYSIS_DAILY_CAP: z.coerce.number().int().min(1).max(30).default(15),
    FORM_ANALYSIS_DAILY_RETRY_CAP: z.coerce
      .number()
      .int()
      .min(1)
      .max(10)
      .default(5),
    EMAIL_TRANSPORT: z.enum(["resend", "fake"]).default("fake"),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).default("Cali AI <noreply@mail.cali-ai.com>"),
    EMAIL_REPLY_TO: z.string().min(1).default("support@cali-ai.com"),
    EMAIL_CODE_SECRET: z
      .string()
      .min(32, "EMAIL_CODE_SECRET must be at least 32 characters"),
    EMAIL_CODE_TTL: durationString().default("10m" as StringValue),
    EMAIL_CODE_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
    EMAIL_CODE_RESEND_COOLDOWN: durationString().default("60s" as StringValue),
    EMAIL_CODE_DAILY_CAP: z.coerce.number().int().min(1).max(50).default(10),
    EMAIL_CODE_DAILY_MAX_WRONG_GUESSES: z.coerce
      .number()
      .int()
      .min(1)
      .default(50),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === "production" && !v.ANTHROPIC_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["ANTHROPIC_API_KEY"],
        message: "ANTHROPIC_API_KEY is required in production",
      });
    }

    if (v.NODE_ENV === "production" && v.EMAIL_TRANSPORT !== "resend") {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_TRANSPORT"],
        message: "EMAIL_TRANSPORT must be resend in production",
      });
    }

    const isResendKeyRequired =
      v.NODE_ENV === "production" || v.EMAIL_TRANSPORT === "resend";
    if (isResendKeyRequired && !v.RESEND_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message:
          "RESEND_API_KEY is required in production and when EMAIL_TRANSPORT is resend",
      });
    }

    if (ms(v.EMAIL_CODE_TTL) < ms(EMAIL_CODE_MIN_TTL)) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_CODE_TTL"],
        message: `EMAIL_CODE_TTL must be at least ${EMAIL_CODE_MIN_TTL}, so email retries finish before the code expires`,
      });
    }

    if (ms(v.EMAIL_CODE_TTL) > ms(EMAIL_CODE_MAX_TTL)) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_CODE_TTL"],
        message: `EMAIL_CODE_TTL must be at most ${EMAIL_CODE_MAX_TTL}`,
      });
    }

    const cooldownMs = ms(v.EMAIL_CODE_RESEND_COOLDOWN);
    if (
      cooldownMs < ms(EMAIL_CODE_MIN_RESEND_COOLDOWN) ||
      cooldownMs > ms(v.EMAIL_CODE_TTL)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_CODE_RESEND_COOLDOWN"],
        message: `EMAIL_CODE_RESEND_COOLDOWN must be at least ${EMAIL_CODE_MIN_RESEND_COOLDOWN} and at most EMAIL_CODE_TTL; a number without a unit means milliseconds`,
      });
    }

    const minDeadline =
      2 * v.LLM_PRIMARY_TIMEOUT_MS + v.LLM_FALLBACK_TIMEOUT_MS;
    if (v.AI_GENERATION_DEADLINE_MS < minDeadline) {
      ctx.addIssue({
        code: "custom",
        path: ["AI_GENERATION_DEADLINE_MS"],
        message: `AI_GENERATION_DEADLINE_MS must cover two primary attempts and one fallback attempt (${minDeadline} ms)`,
      });
    }

    const budget =
      v.ANALYSIS_MAX_ATTEMPTS * ANALYSIS_COMPUTE_MARGIN_MS +
      v.ANALYSIS_BACKOFF_DELAY_MS * (2 ** (v.ANALYSIS_MAX_ATTEMPTS - 1) - 1);

    if (v.ANALYSIS_STUCK_TIMEOUT_MS <= budget) {
      ctx.addIssue({
        code: "custom",
        path: ["ANALYSIS_STUCK_TIMEOUT_MS"],
        message: `ANALYSIS_STUCK_TIMEOUT_MS must exceed the worst-case retry budget of ${budget} ms`,
      });
    }

    if (
      v.ANALYSIS_STUCK_TIMEOUT_MS + v.ANALYSIS_REAPER_INTERVAL_MS >
      ANALYSIS_MAX_PROCESSING_MS
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ANALYSIS_REAPER_INTERVAL_MS"],
        message: `ANALYSIS_STUCK_TIMEOUT_MS + ANALYSIS_REAPER_INTERVAL_MS must not exceed ${ANALYSIS_MAX_PROCESSING_MS} ms`,
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  console.error(getZodErrorMessage(parsed.error));
  throw new Error("Invalid environment variables");
}

const parsedData = parsed.data;

export const env = {
  runtimeEnv: parsedData.NODE_ENV,
  port: parsedData.PORT,
  serviceName: parsedData.SERVICE_NAME,
  logLevel: parsedData.LOG_LEVEL,
  databaseUrl: parsedData.DATABASE_URL,
  jwt: {
    secret: parsedData.JWT_SECRET,
    expiresIn: parsedData.JWT_EXPIRES_IN,
    refreshExpiresIn: parsedData.REFRESH_TOKEN_EXPIRES_IN,
  },
  corsAllowedOrigins: parsedData.CORS_ALLOWED_ORIGINS,
  googleClientIds: parsedData.GOOGLE_CLIENT_IDS,
  redis: {
    url: parsedData.REDIS_URL,
  },
  analysis: {
    maxAttempts: parsedData.ANALYSIS_MAX_ATTEMPTS,
    backoffDelayMs: parsedData.ANALYSIS_BACKOFF_DELAY_MS,
    stuckTimeoutMs: parsedData.ANALYSIS_STUCK_TIMEOUT_MS,
    reaperIntervalMs: parsedData.ANALYSIS_REAPER_INTERVAL_MS,
    pendingTimeoutMs: parsedData.ANALYSIS_PENDING_TIMEOUT_MS,
  },
  llm: {
    apiKey: parsedData.ANTHROPIC_API_KEY,
    primaryModel: parsedData.LLM_MODEL_PRIMARY,
    fallbackModel: parsedData.LLM_MODEL_FALLBACK,
    primaryEffort: parsedData.LLM_EFFORT_PRIMARY,
    fallbackEffort: parsedData.LLM_EFFORT_FALLBACK,
    primaryTimeoutMs: parsedData.LLM_PRIMARY_TIMEOUT_MS,
    fallbackTimeoutMs: parsedData.LLM_FALLBACK_TIMEOUT_MS,
    maxTokens: parsedData.LLM_MAX_TOKENS,
  },
  aiGeneration: {
    dailyCap: parsedData.AI_GENERATION_DAILY_CAP,
    deadlineMs: parsedData.AI_GENERATION_DEADLINE_MS,
  },
  formAnalysis: {
    dailyCap: parsedData.FORM_ANALYSIS_DAILY_CAP,
    dailyRetryCap: parsedData.FORM_ANALYSIS_DAILY_RETRY_CAP,
  },
  email: {
    transport: parsedData.EMAIL_TRANSPORT,
    resendApiKey: parsedData.RESEND_API_KEY,
    from: parsedData.EMAIL_FROM,
    replyTo: parsedData.EMAIL_REPLY_TO,
  },
  emailCode: {
    secret: parsedData.EMAIL_CODE_SECRET,
    ttl: parsedData.EMAIL_CODE_TTL,
    maxAttempts: parsedData.EMAIL_CODE_MAX_ATTEMPTS,
    resendCooldown: parsedData.EMAIL_CODE_RESEND_COOLDOWN,
    dailyCap: parsedData.EMAIL_CODE_DAILY_CAP,
    dailyMaxWrongGuesses: parsedData.EMAIL_CODE_DAILY_MAX_WRONG_GUESSES,
  },
  r2: {
    accountId: parsedData.R2_ACCOUNT_ID,
    accessKeyId: parsedData.R2_ACCESS_KEY_ID,
    secretAccessKey: parsedData.R2_SECRET_ACCESS_KEY,
    bucketName: parsedData.R2_BUCKET_NAME,
    publicDomain: parsedData.R2_PUBLIC_DOMAIN,
  },
};
