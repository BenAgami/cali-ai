import pino from "pino";

import { env } from "../config/env";

const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
  "password",
  "*.password",
  "passwordHash",
  "*.passwordHash",
  "token",
  "*.token",
  "refreshToken",
  "*.refreshToken",
  "apiKey",
  "*.apiKey",
  // Not `*.code`: that would also hide `err.code`, such as ECONNREFUSED.
  "code",
  "variables.code",
  "*.variables.code",
  // ioredis attaches the rejected command, whose args hold the whole job.
  "err.command.args",
];

export const logger = pino({
  level: env.logLevel ?? (env.runtimeEnv === "production" ? "info" : "debug"),
  base: { service: env.serviceName, env: env.runtimeEnv },
  redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
  transport:
    env.runtimeEnv === "development"
      ? { target: "pino-pretty", options: { colorize: true } }
      : undefined,
});

export type Logger = typeof logger;
