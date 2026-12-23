import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import type MyJwtPayload from "../../types/myJwtPayload";
import { env } from "../../config/env";

/** An unverified user is treated as anonymous, so only public data is served. */
const optionalAuth = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    jwt.verify(token, env.jwt.secret, (err, decoded) => {
      if (err) return;
      const payload = decoded as MyJwtPayload;
      if (payload.isEmailVerified === true) req.user = payload;
    });
  }

  next();
};

export default optionalAuth;
