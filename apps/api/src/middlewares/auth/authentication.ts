import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { UnauthorizedError } from "../../errors";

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
const authenticateToken = async (
  req: Request,
  _: Response,
  next: NextFunction,
) => {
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

  req.user = payload;
  next();
};

export default authenticateToken;
