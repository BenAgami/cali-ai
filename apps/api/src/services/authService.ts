import bcrypt from "bcrypt";

import { getPrismaClient } from "@repo/db";
import {
  API_ERROR_CODES,
  type RegisterValues,
  type LoginValues,
} from "@repo/common";

import { ConflictError, UnauthorizedError } from "../errors";

import generateJwtToken from "../utils/generateJwtToken";
import {
  PrismaErrorCode,
  isPrismaKnownRequestError,
} from "../utils/prismaErrorCodes";
import { normalizeString } from "../utils/normalizeString";

import emailVerificationService from "./emailVerificationService";
import refreshTokenService from "./refreshTokenService";
import sessionService from "./sessionService";

const createEmailTakenError = () =>
  new ConflictError(
    "User with this email already exists",
    API_ERROR_CODES.EMAIL_TAKEN,
  );

class AuthService {
  private static readonly BCRYPT_ROUNDS = 10;
  private static readonly MAX_USERNAME_ATTEMPTS = 10;
  private static readonly INVALID_CREDENTIALS_MESSAGE =
    "Invalid email or password";

  private get prisma() {
    return getPrismaClient();
  }

  private static generateRandomDigits(length: number = 4): string {
    return Math.floor(Math.random() * Math.pow(10, length))
      .toString()
      .padStart(length, "0");
  }

  private async generateUniqueUsername(baseUsername: string): Promise<string> {
    for (
      let attempt = 0;
      attempt < AuthService.MAX_USERNAME_ATTEMPTS;
      attempt++
    ) {
      const username = `${baseUsername}${AuthService.generateRandomDigits(4)}`;
      const existing = await this.prisma.user.findUnique({
        where: { username },
      });
      if (!existing) return username;
    }
    throw new ConflictError(
      "Unable to generate a unique username. Please try again.",
    );
  }

  async register(data: RegisterValues) {
    const { email, password, name } = data;
    const normalizedEmail = normalizeString(email);

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      const isDeleted = await emailVerificationService.deleteIfAbandoned(
        existingUser.id,
      );
      if (!isDeleted) throw createEmailTakenError();
    }

    const baseUsername = normalizedEmail.split("@")[0];
    const username = await this.generateUniqueUsername(baseUsername);
    const hashedPassword = await bcrypt.hash(
      password,
      AuthService.BCRYPT_ROUNDS,
    );

    try {
      const user = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: hashedPassword,
          fullName: name,
          username,
        },
        select: {
          id: true,
          uuid: true,
          email: true,
          fullName: true,
          username: true,
          createdAt: true,
          role: true,
          emailVerifiedAt: true,
        },
      });

      await emailVerificationService.trySendCode(user.id);

      return await sessionService.createSession(user);
    } catch (error) {
      if (
        isPrismaKnownRequestError(error) &&
        error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION &&
        Array.isArray(error.meta?.target)
      ) {
        if (error.meta.target.includes("email")) throw createEmailTakenError();
        if (error.meta.target.includes("username"))
          throw new ConflictError("Username already taken");
      }
      throw error;
    }
  }

  async login(data: LoginValues) {
    const { email, password } = data;
    const normalizedEmail = normalizeString(email);

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedError(AuthService.INVALID_CREDENTIALS_MESSAGE);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedError(AuthService.INVALID_CREDENTIALS_MESSAGE);
    }

    const { passwordHash: _, ...userWithoutPassword } = user;

    return sessionService.createSession(userWithoutPassword);
  }

  async refresh(incomingRaw: string) {
    const { userId, newRefreshToken } =
      await refreshTokenService.rotateRefreshToken(incomingRaw);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { uuid: true, role: true, emailVerifiedAt: true },
    });

    if (!user) throw new UnauthorizedError("Invalid refresh token");

    const { uuid, role } = user;
    const isEmailVerified = user.emailVerifiedAt !== null;
    const token = generateJwtToken({ uuid, role, isEmailVerified });

    return {
      user: { uuid, isEmailVerified },
      token,
      refreshToken: newRefreshToken,
    };
  }
}

export default new AuthService();
