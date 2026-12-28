import { API_ERROR_CODES, type SocialLoginValues } from "@repo/common";
import { getPrismaClient, type Prisma } from "@repo/db";

import {
  BadRequestError,
  ConflictError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../errors";
import { logger } from "../lib/logger";
import { oidcProviders } from "../lib/oidc/providers";
import { verifyIdToken, type IdTokenClaims } from "../lib/oidc/verifyIdToken";
import { generateUniqueUsername } from "../utils/generateUniqueUsername";
import { normalizeString } from "../utils/normalizeString";
import {
  PrismaErrorCode,
  isPrismaKnownRequestError,
} from "../utils/prismaErrorCodes";
import { toError } from "../utils/toError";

import emailVerificationService from "./emailVerificationService";
import nonceService from "./nonceService";
import sessionService from "./sessionService";

type VerifiedIdentity = Omit<IdTokenClaims, "nonce"> &
  Pick<SocialLoginValues, "provider">;

const SESSION_USER_SELECT = {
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

class SocialAuthService {
  private get prisma() {
    return getPrismaClient();
  }

  async createNonce(): Promise<string> {
    try {
      return await nonceService.createNonce();
    } catch (error) {
      return this.rejectAsUnavailable(error);
    }
  }

  async signIn(credential: SocialLoginValues) {
    const identity = await this.verifyIdentity(credential);
    if (!identity) throw new UnauthorizedError("Invalid sign-in token");

    const existingUser = await this.findUserByIdentity(identity);
    if (existingUser) return this.startSession(existingUser, false);

    return this.signUp(identity);
  }

  /**
   * Returns null when the token is invalid or was already used. Each token
   * works once, so the caller can't verify the same one again.
   */
  private async verifyIdentity({
    provider,
    idToken,
  }: SocialLoginValues): Promise<VerifiedIdentity | null> {
    try {
      const claims = await verifyIdToken(idToken, oidcProviders[provider]);
      if (!claims) return null;

      const { nonce, ...identity } = claims;
      const isNonceValid = await nonceService.consumeNonce(nonce);
      return isNonceValid ? { provider, ...identity } : null;
    } catch (error) {
      return this.rejectAsUnavailable(error);
    }
  }

  private async signUp(identity: VerifiedIdentity) {
    if (!identity.verifiedEmail) {
      throw new BadRequestError(
        "The provider didn't share a verified email address",
        API_ERROR_CODES.EMAIL_REQUIRED,
      );
    }
    const email = normalizeString(identity.verifiedEmail);
    await this.deleteAbandonedSignup(email);

    const emailName = email.split("@")[0];
    const username = await generateUniqueUsername(emailName);

    try {
      // Together, so a retry after a failure still counts as a new user.
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            username,
            fullName: identity.name ?? emailName,
            emailVerifiedAt: new Date(),
            identities: {
              create: {
                provider: identity.provider,
                providerUserId: identity.providerUserId,
              },
            },
          },
          select: SESSION_USER_SELECT,
        });
        return this.startSession(user, true, tx);
      });
    } catch (error) {
      if (
        !isPrismaKnownRequestError(error) ||
        error.code !== PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
      ) {
        throw error;
      }
    }

    // A simultaneous first sign-in may have created this same user.
    const concurrentUser = await this.findUserByIdentity(identity);
    if (concurrentUser) return this.startSession(concurrentUser, false);

    const emailOwner = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    // Never link by email: linking must be the user's explicit choice.
    if (emailOwner) {
      throw new ConflictError(
        "An account with this email already exists. Sign in with your existing method.",
        API_ERROR_CODES.ACCOUNT_EXISTS,
      );
    }
    throw new ConflictError("Username already taken");
  }

  /** An abandoned, unverified signup must not block the email's real owner. */
  private async deleteAbandonedSignup(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (user) await emailVerificationService.deleteIfAbandoned(user.id);
  }

  private async findUserByIdentity({
    provider,
    providerUserId,
  }: VerifiedIdentity) {
    const identity = await this.prisma.userIdentity.findUnique({
      where: {
        provider_providerUserId: { provider, providerUserId },
      },
      select: { user: { select: SESSION_USER_SELECT } },
    });
    return identity?.user ?? null;
  }

  private async startSession(
    user: Prisma.UserGetPayload<{ select: typeof SESSION_USER_SELECT }>,
    isNewUser: boolean,
    tx?: Prisma.TransactionClient,
  ) {
    const session = await sessionService.createSession(user, tx);
    return { ...session, isNewUser };
  }

  private rejectAsUnavailable(error: unknown): never {
    logger.error({ err: toError(error) }, "Social sign-in is unavailable");
    throw new ServiceUnavailableError(
      "Social sign-in is unavailable, please retry shortly",
    );
  }
}

export default new SocialAuthService();
