import pino from "pino";

import { env } from "../config/env";

const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
  "password",
  "*.password",
  "newPassword",
  "*.newPassword",
  "passwordHash",
  "*.passwordHash",
  "token",
  "*.token",
  "refreshToken",
  "*.refreshToken",
  "idToken",
  "*.idToken",
  "authorizationCode",
  "*.authorizationCode",
  "nonce",
  "*.nonce",
  "apiKey",
  "*.apiKey",
  "birthDate",
  "*.birthDate",
  "code",
  "variables.code",
  "*.variables.code",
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
