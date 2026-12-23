import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { API_ERROR_CODES } from "@repo/common";

import { ForbiddenError, UnauthorizedError } from "../../errors";

import type MyJwtPayload from "../../types/myJwtPayload";
import { env } from "../../config/env";
import userService from "../../services/userService";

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

/**
 * A token stays valid until it expires, even after its user is deleted, so the
 * user is looked up on every request.
 */
const authenticateRequest = async (req: Request): Promise<MyJwtPayload> => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Authorization header missing or malformed");
  }

  const payload = verifyToken(authHeader.split(" ")[1]);

  const isExistingUser =
    payload.sub !== undefined &&
    (await userService.isExistingUser(payload.sub));
  if (!isExistingUser) {
    throw new UnauthorizedError("Invalid token");
  }

  return payload;
};

/** Rejects unverified users. A token without the claim counts as unverified. */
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
