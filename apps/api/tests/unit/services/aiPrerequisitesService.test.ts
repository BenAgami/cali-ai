import { StatusCodes } from "http-status-codes";

import { getPrismaClient } from "@repo/db";
import { AI_CONSENT_VERSION } from "@repo/common";

import { NotFoundError } from "../../../src/errors";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));

const { AiPrerequisitesService } =
  await import("../../../src/services/aiPrerequisitesService");

let prisma: PrismaMock;
let service: InstanceType<typeof AiPrerequisitesService>;

const completeUser = {
  experienceLevel: "BEGINNER",
  birthDate: new Date("1996-06-15T00:00:00.000Z"),
  sex: null,
  aiConsentVersion: AI_CONSENT_VERSION,
  goals: [{ goalType: "STRENGTH", title: "10 pull-ups" }],
};
const metric = {
  heightCm: 180,
  weightKg: 75,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

beforeEach(() => {
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.bodyMetric.findFirst.mockResolvedValue(metric);
  service = new AiPrerequisitesService();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AiPrerequisitesService.assertAiPrerequisites", () => {
  it("throws NotFoundError when the user is missing", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.assertAiPrerequisites(7)).rejects.toThrow(
      new NotFoundError("User not found"),
    );
  });

  it.for([
    [
      "no experience level",
      { ...completeUser, experienceLevel: null },
      metric,
      "PROFILE_INCOMPLETE",
    ],
    [
      "no active goal",
      { ...completeUser, goals: [] },
      metric,
      "PROFILE_INCOMPLETE",
    ],
    [
      "no birth date",
      { ...completeUser, birthDate: null },
      metric,
      "BIRTH_DATE_REQUIRED",
    ],
    ["no body metric", completeUser, null, "BODY_METRICS_REQUIRED"],
    [
      "only a height",
      completeUser,
      { ...metric, weightKg: null },
      "BODY_METRICS_REQUIRED",
    ],
    [
      "only a weight",
      completeUser,
      { ...metric, heightCm: null },
      "BODY_METRICS_REQUIRED",
    ],
    [
      "an outdated consent version",
      { ...completeUser, aiConsentVersion: "old" },
      metric,
      "AI_CONSENT_REQUIRED",
    ],
  ])("rejects with 428 for %s", async ([_label, user, bodyMetric, code]) => {
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.bodyMetric.findFirst.mockResolvedValue(bodyMetric);

    await expect(service.assertAiPrerequisites(7)).rejects.toMatchObject({
      status: StatusCodes.PRECONDITION_REQUIRED,
      code,
    });
  });

  it("returns the AI user context without a skipped sex", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-01T00:00:00.000Z"));
    prisma.user.findUnique.mockResolvedValue(completeUser);

    await expect(service.assertAiPrerequisites(7)).resolves.toEqual({
      userId: 7,
      experienceLevel: "BEGINNER",
      goal: { goalType: "STRENGTH", title: "10 pull-ups" },
      heightCm: 180,
      weightKg: 75,
      age: 30,
      sex: null,
    });
  });

  it.for([
    ["the day before a birthday", "2026-06-14T23:59:59.000Z", 29],
    ["on the birthday", "2026-06-15T00:00:00.000Z", 30],
  ] as const)(
    "returns the age %s, and never the birth date",
    async ([_label, now, age]) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(now));
      prisma.user.findUnique.mockResolvedValue({
        ...completeUser,
        sex: "FEMALE",
      });

      const context = await service.assertAiPrerequisites(7);

      expect(context).toMatchObject({ age, sex: "FEMALE" });
      expect(context).not.toHaveProperty("birthDate");
    },
  );
});

describe("AiPrerequisitesService.assertAiConsent", () => {
  it("accepts the current consent version", async () => {
    prisma.user.findUnique.mockResolvedValue({
      aiConsentVersion: AI_CONSENT_VERSION,
    });

    await expect(service.assertAiConsent(7)).resolves.toBeUndefined();
  });

  it.for([
    ["withdrawn", null],
    ["outdated", "1999-01-01"],
  ] as const)("rejects %s consent", async ([_label, aiConsentVersion]) => {
    prisma.user.findUnique.mockResolvedValue({ aiConsentVersion });

    await expect(service.assertAiConsent(7)).rejects.toMatchObject({
      status: StatusCodes.PRECONDITION_REQUIRED,
      code: "AI_CONSENT_REQUIRED",
    });
  });

  it("throws NotFoundError when the user is missing", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.assertAiConsent(7)).rejects.toThrow(
      new NotFoundError("User not found"),
    );
  });
});
