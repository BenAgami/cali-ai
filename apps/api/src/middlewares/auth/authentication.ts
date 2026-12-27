import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { API_ERROR_CODES } from "@repo/common";

import { ForbiddenError, UnauthorizedError } from "../../errors";

import type MyJwtPayload from "../../types/myJwtPayload";
import { env } from "../../config/env";

import { isCurrentToken } from "./isCurrentToken";

const verifyToken = (token: string): MyJwtPayload => {
  try {
    return jwt.verify(token, env.jwt.secret) as MyJwtPayload;
  } catch (error) {
    throw new UnauthorizedError(
      error instanceof jwt.TokenExpiredError
        ? "Token expired"
        : "Invalid token",
    );
  }
};

const authenticateRequest = async (req: Request): Promise<MyJwtPayload> => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Authorization header missing or malformed");
  }

  const payload = verifyToken(authHeader.split(" ")[1]);

  if (!(await isCurrentToken(payload))) {
    throw new UnauthorizedError("Invalid token");
  }

  return payload;
};

/** Rejects unverified users. */
export const authenticateToken = async (
  req: Request,
  _: Response,
  next: NextFunction,
) => {
  const payload = await authenticateRequest(req);
  if (payload.isEmailVerified !== true) {
    throw new ForbiddenError(
      "Verify your email address to continue.",
      API_ERROR_CODES.EMAIL_NOT_VERIFIED,
    );
  }

  req.user = payload;
  next();
};

/**
 * Only for routes that unverified users need. Each one must also be on the
 * allowlist in `tests/unit/routes/unverifiedAccess.test.ts`.
 */
export const authenticateAllowingUnverified = async (
  req: Request,
  _: Response,
  next: NextFunction,
) => {
  req.user = await authenticateRequest(req);
  next();
};
