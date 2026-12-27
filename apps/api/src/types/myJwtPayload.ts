import type { JwtPayload } from "jsonwebtoken";
import type { Role } from "@repo/db";

interface MyJwtPayload extends JwtPayload {
  role: Role;
  isEmailVerified: boolean;
  /** Missing from tokens issued before the claim existed. */
  sessionVersion?: number;
}

export default MyJwtPayload;
