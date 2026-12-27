import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import type MyJwtPayload from "../../types/myJwtPayload";
import { env } from "../../config/env";

import { isCurrentToken } from "./isCurrentToken";

const decodeToken = (token: string): MyJwtPayload | null => {
  try {
    return jwt.verify(token, env.jwt.secret) as MyJwtPayload;
  } catch {
    return null;
  }
};

/**
 * An unverified user, or one whose session has ended, is treated as anonymous,
 * so only public data is served.
 */
const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const payload = decodeToken(authHeader.split(" ")[1]);
    if (payload?.isEmailVerified === true && (await isCurrentToken(payload))) {
      req.user = payload;
    }
  }

  next();
};

export default optionalAuth;
