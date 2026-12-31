import {
  getPrismaClient,
  type ExperienceLevel,
  type GoalType,
  type Sex,
} from "@repo/db";
import {
  calculateAge,
  getMissingAiPrerequisites,
  hasCurrentAiConsent,
  hasHeightAndWeight,
  type AiPrerequisiteCode,
} from "@repo/common";

import { NotFoundError, PreconditionRequiredError } from "../errors";
import { toCalendarDate } from "../utils/calendarDate";

import bodyMetricService from "./bodyMetricService";

export type AiUserContext = {
  userId: number;
  experienceLevel: ExperienceLevel;
  goal: { goalType: GoalType; title: string };
  heightCm: number;
  weightKg: number;
  /** Never the birth date, which must not reach the AI provider. */
  age: number;
  sex: Sex | null;
};

const MESSAGES: Record<AiPrerequisiteCode, string> = {
  PROFILE_INCOMPLETE:
    "Set your fitness level and primary goal before using AI features",
  BIRTH_DATE_REQUIRED: "Add your birth date before using AI features",
  BODY_METRICS_REQUIRED: "Add your height and weight before using AI features",
  AI_CONSENT_REQUIRED: "Accept the AI privacy notice before using AI features",
};

const createMissingError = (code: AiPrerequisiteCode) =>
  new PreconditionRequiredError(MESSAGES[code], code);

export class AiPrerequisitesService {
  private get prisma() {
    return getPrismaClient();
  }

  async assertAiPrerequisites(userId: number): Promise<AiUserContext> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        experienceLevel: true,
        birthDate: true,
        sex: true,
        aiConsentVersion: true,
        goals: {
          where: { status: "ACTIVE" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { goalType: true, title: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundError("User not found");
    }

    const bodyMetric = await bodyMetricService.getLatest(userId);
    const goal = user.goals[0];
    const { birthDate } = user;

    const missing = getMissingAiPrerequisites({
      experienceLevel: user.experienceLevel,
      hasActiveGoal: goal !== undefined,
      hasBirthDate: birthDate !== null,
      hasHeightAndWeight: hasHeightAndWeight(bodyMetric),
      aiConsentVersion: user.aiConsentVersion,
    });

    const [code] = missing;
    if (code) throw createMissingError(code);
    // Never true here, but the compiler can't tell that from `missing`.
    if (!birthDate) throw createMissingError("BIRTH_DATE_REQUIRED");
    if (!hasHeightAndWeight(bodyMetric)) {
      throw createMissingError("BODY_METRICS_REQUIRED");
    }

    return {
      userId,
      experienceLevel: user.experienceLevel!,
      goal: { goalType: goal.goalType, title: goal.title },
      heightCm: bodyMetric.heightCm,
      weightKg: bodyMetric.weightKg,
      age: calculateAge(toCalendarDate(birthDate), new Date()),
      sex: user.sex,
    };
  }

  /** For work that is already running, when consent may have been withdrawn. */
  async assertAiConsent(userId: number): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { aiConsentVersion: true },
    });

    if (!user) {
      throw new NotFoundError("User not found");
    }

    if (!hasCurrentAiConsent(user.aiConsentVersion)) {
      throw createMissingError("AI_CONSENT_REQUIRED");
    }
  }
}

export default new AiPrerequisitesService();
