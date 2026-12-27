import { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

import { normalizeString } from "../../utils/normalizeString";

/** Needs a validated body, so a limiter with this key runs after validation. */
export const ipAndEmailKey = ({ ip = "", body }: Request): string => {
  const { email } = body as { email: string };
  return `${ipKeyGenerator(ip)}|${normalizeString(email)}`;
};
