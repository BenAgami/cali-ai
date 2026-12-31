import type { Prisma, Role } from "@repo/db";

import generateJwtToken from "../utils/generateJwtToken";

import refreshTokenService from "./refreshTokenService";

/**
 * The only user fields to read for a session, because all of them except
 * `emailVerifiedAt` and `sessionVersion` are sent to the client.
 */
export const SESSION_USER_SELECT = {
  id: true,
  uuid: true,
  email: true,
  fullName: true,
  username: true,
  createdAt: true,
  role: true,
  emailVerifiedAt: true,
  sessionVersion: true,
} satisfies Prisma.UserSelect;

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
