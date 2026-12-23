import type { Role } from "@repo/db";

import generateJwtToken from "../utils/generateJwtToken";

import refreshTokenService from "./refreshTokenService";

type SessionUser = {
  id: number;
  uuid: string;
  role: Role;
  emailVerifiedAt: Date | null;
};

class SessionService {
  /** Signs the user in with a new token pair. */
  async createSession<T extends SessionUser>(sessionUser: T) {
    const { emailVerifiedAt, ...user } = sessionUser;
    const isEmailVerified = emailVerifiedAt !== null;

    const token = generateJwtToken({
      uuid: sessionUser.uuid,
      role: sessionUser.role,
      isEmailVerified,
    });
    const refreshToken = await refreshTokenService.createRefreshToken(
      sessionUser.id,
    );

    return { user: { ...user, isEmailVerified }, token, refreshToken };
  }
}

export default new SessionService();
