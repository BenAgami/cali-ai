import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { UnauthorizedError } from "../../errors";

import type MyJwtPayload from "../../types/myJwtPayload";
import { env } from "../../config/env";

const authenticateToken = (req: Request, _: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return next(
      new UnauthorizedError("Authorization header missing or malformed"),
    );
  }
  const token = authHeader.split(" ")[1];

  jwt.verify(token, env.jwt.secret, (err, user) => {
    if (err) {
      return next(
        new UnauthorizedError(
          err instanceof jwt.TokenExpiredError
            ? "Token expired"
            : "Invalid token",
        ),
      );
    }
    req.user = user as MyJwtPayload;
    next();
  });
};

export default authenticateToken;
