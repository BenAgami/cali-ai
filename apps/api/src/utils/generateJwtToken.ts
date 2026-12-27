import jwt from "jsonwebtoken";

import { env } from "../config/env";
import type { Role } from "@repo/db";

interface SignedPayload {
  uuid: string;
  role: Role;
  isEmailVerified: boolean;
}

const generateJwtToken = (user: SignedPayload) => {
  return jwt.sign(
    {
      sub: user.uuid,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn },
  );
};

export default generateJwtToken;
