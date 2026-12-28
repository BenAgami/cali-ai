import type { Prisma, Role } from "@repo/db";

import generateJwtToken from "../utils/generateJwtToken";

import refreshTokenService from "./refreshTokenService";

type SessionUser = {
  id: number;
  uuid: string;
  role: Role;
  emailVerifiedAt: Date | null;
  sessionVersion: number;
};

type Session<T extends SessionUser> = {
  user: Omit<T, "emailVerifiedAt" | "sessionVersion"> & {
    isEmailVerified: boolean;
  };
  token: string;
  refreshToken: string;
};

class SessionService {
  /**
   * Signs the user in with a new token pair. `sessionVersion` must be the one
   * read when the user proved who they are. Pass `tx` to sign in together with
   * the caller's own changes.
   */
  async createSession<T extends SessionUser>(
    sessionUser: T,
    tx?: Prisma.TransactionClient,
  ): Promise<Session<T>> {
    const { emailVerifiedAt, sessionVersion, ...user } = sessionUser;
    const isEmailVerified = emailVerifiedAt !== null;

    const token = generateJwtToken({
      uuid: sessionUser.uuid,
      role: sessionUser.role,
      isEmailVerified,
      sessionVersion,
    });
    const refreshToken = await refreshTokenService.createRefreshToken(
      sessionUser.id,
      sessionVersion,
      tx,
    );

    return { user: { ...user, isEmailVerified }, token, refreshToken };
  }
}

export default new SessionService();
