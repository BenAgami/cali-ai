import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { getPrismaClient } from "@repo/db";
import {
  API_ERROR_CODES,
  isBelowMinimumAge,
  type AiConsentValues,
  type UpdateProfileValues,
  type UpsertGoalValues,
} from "@repo/common";

import { BadRequestError, ConflictError, NotFoundError } from "../errors";

import {
  PrismaErrorCode,
  isPrismaKnownRequestError,
} from "../utils/prismaErrorCodes";
import { avatarKeyPrefix } from "../utils/avatarKeyPrefix";
import { fromCalendarDate, toCalendarDate } from "../utils/calendarDate";
import { normalizeString } from "../utils/normalizeString";

import { r2Client } from "../lib/r2";
import { env } from "../config/env";

const toBirthDateField = (birthDate: Date | null): string | null =>
  birthDate && toCalendarDate(birthDate);

export class UserService {
  private get prisma() {
    return getPrismaClient();
  }

  async isExistingUser(uuid: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { uuid },
      select: { id: true },
    });

    return user !== null;
  }

  /** False when the user is gone, or signed out everywhere since the token. */
  async isCurrentSession(
    uuid: string,
    sessionVersion: number,
  ): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { uuid },
      select: { sessionVersion: true },
    });

    return user !== null && user.sessionVersion === sessionVersion;
  }

  async getUserByUuid(uuid: string) {
    const user = await this.prisma.user.findUnique({
      where: { uuid },
      select: {
        id: true,
        uuid: true,
        email: true,
        fullName: true,
        username: true,
        avatarUrl: true,
        experienceLevel: true,
        birthDate: true,
        sex: true,
        createdAt: true,
        updatedAt: true,
        role: true,
        emailVerifiedAt: true,
        passwordHash: true,
        aiConsentAt: true,
        aiConsentVersion: true,
        goals: {
          where: { status: "ACTIVE" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            goalType: true,
            title: true,
            targetValue: true,
            targetUnit: true,
          },
        },
        bodyMetrics: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          select: { heightCm: true, weightKg: true, createdAt: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundError("User not found");
    }

    const { birthDate, bodyMetrics, emailVerifiedAt, passwordHash, ...rest } =
      user;

    return {
      ...rest,
      birthDate: toBirthDateField(birthDate),
      isEmailVerified: emailVerifiedAt !== null,
      hasPassword: passwordHash !== null,
      bodyMetric: bodyMetrics[0] ?? null,
    };
  }

  async getUserByEmail(email: string) {
    const normalizedEmail = normalizeString(email);

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        uuid: true,
        email: true,
        fullName: true,
        username: true,
        avatarUrl: true,
        experienceLevel: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundError("User not found");
    }

    return user;
  }

  async updateProfile(uuid: string, data: UpdateProfileValues) {
    if (data.birthDate && isBelowMinimumAge(data.birthDate, new Date())) {
      throw new BadRequestError(
        "You can't use Cali AI with this birth date.",
        API_ERROR_CODES.BELOW_MINIMUM_AGE,
      );
    }

    try {
      const user = await this.prisma.user.update({
        where: { uuid },
        data: {
          ...(data.username && { username: data.username }),
          ...(data.avatarUrl && { avatarUrl: data.avatarUrl }),
          ...(data.experienceLevel && {
            experienceLevel: data.experienceLevel,
          }),
          ...(data.birthDate && {
            birthDate: fromCalendarDate(data.birthDate),
          }),
          ...(data.sex !== undefined && { sex: data.sex }),
        },
        select: {
          uuid: true,
          username: true,
          email: true,
          fullName: true,
          avatarUrl: true,
          experienceLevel: true,
          birthDate: true,
          sex: true,
          createdAt: true,
          updatedAt: true,
          role: true,
        },
      });

      return { ...user, birthDate: toBirthDateField(user.birthDate) };
    } catch (error) {
      if (
        isPrismaKnownRequestError(error) &&
        error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
      ) {
        throw new ConflictError("Username already taken");
      }
      throw error;
    }
  }

  async getAvatarUploadUrl(userUuid: string) {
    const key = `${avatarKeyPrefix(userUuid)}${Date.now()}.jpg`;

    const command = new PutObjectCommand({
      Bucket: env.r2.bucketName,
      Key: key,
      ContentType: "image/jpeg",
    });

    const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: 300 });

    return {
      uploadUrl,
      key,
      publicUrl: `https://${env.r2.publicDomain}/${key}`,
    };
  }

  async recordAiConsent(uuid: string, data: AiConsentValues) {
    return this.prisma.user.update({
      where: { uuid },
      data: { aiConsentAt: new Date(), aiConsentVersion: data.version },
      select: { aiConsentAt: true, aiConsentVersion: true },
    });
  }

  async withdrawAiConsent(uuid: string) {
    return this.prisma.user.update({
      where: { uuid },
      data: { aiConsentAt: null, aiConsentVersion: null },
      select: { aiConsentAt: true, aiConsentVersion: true },
    });
  }

  async createGoal(uuid: string, data: UpsertGoalValues) {
    const user = await this.prisma.user.findUnique({
      where: { uuid },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundError("User not found");
    }

    const goal = await this.prisma.userGoal.create({
      data: {
        userId: user.id,
        goalType: data.goalType,
        title: data.title,
        targetValue: data.targetValue,
        targetUnit: data.targetUnit,
        status: "ACTIVE",
      },
      select: {
        id: true,
        goalType: true,
        title: true,
        targetValue: true,
        targetUnit: true,
        status: true,
        createdAt: true,
      },
    });

    return goal;
  }
}

export default new UserService();
