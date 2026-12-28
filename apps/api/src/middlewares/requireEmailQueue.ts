import type { NextFunction, Request, Response } from "express";

import { ServiceUnavailableError } from "../errors";
import { redisConnection } from "../lib/redis";

/**
 * Refuses the request while emails can't be queued. It runs before any account
 * lookup, so the answer is the same for every address.
 */
const requireEmailQueue = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (redisConnection.status !== "ready") {
    res.locals.isCodeSkipped = true;
    throw new ServiceUnavailableError(
      "We couldn't send the code, please retry shortly",
    );
  }
  next();
};

export default requireEmailQueue;
