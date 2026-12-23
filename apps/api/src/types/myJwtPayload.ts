import type { JwtPayload } from "jsonwebtoken";
import type { Role } from "@repo/db";

interface MyJwtPayload extends JwtPayload {
  role: Role;
  /** Missing from tokens issued before email verification existed. */
  isEmailVerified?: boolean;
}

export default MyJwtPayload;
