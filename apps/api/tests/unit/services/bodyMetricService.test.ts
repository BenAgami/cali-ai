import { getPrismaClient } from "@repo/db";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));

const { BodyMetricService } =
  await import("../../../src/services/bodyMetricService");

let prisma: PrismaMock;
let service: InstanceType<typeof BodyMetricService>;

const select = { heightCm: true, weightKg: true, createdAt: true };
const latest = (heightCm: number | null, weightKg: number | null) => ({
  heightCm,
  weightKg,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
});

beforeEach(() => {
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.user.findUnique.mockResolvedValue({ id: 7 });
  service = new BodyMetricService();
});

describe("BodyMetricService.getLatest", () => {
  it("queries the newest row for the user", async () => {
    prisma.bodyMetric.findFirst.mockResolvedValue(null);

    const result = await service.getLatest(7);

    expect(result).toBeNull();
    expect(prisma.bodyMetric.findFirst).toHaveBeenCalledWith({
      where: { userId: 7 },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select,
    });
  });
});

describe("BodyMetricService.saveIfChanged", () => {
  it("creates a rounded row when none exists", async () => {
    prisma.bodyMetric.findFirst.mockResolvedValue(null);
    prisma.bodyMetric.create.mockResolvedValue(latest(180, 75.1));

    const result = await service.saveIfChanged("uuid-1", {
      heightCm: 180.04,
      weightKg: 75.06,
    });

    expect(prisma.bodyMetric.create).toHaveBeenCalledWith({
      data: { userId: 7, heightCm: 180, weightKg: 75.1 },
      select,
    });
    expect(result.created).toBe(true);
  });

  it("skips the insert when the rounded values match the latest row", async () => {
    const existing = latest(180, 75);
    prisma.bodyMetric.findFirst.mockResolvedValue(existing);

    const result = await service.saveIfChanged("uuid-1", {
      heightCm: 180.02,
      weightKg: 74.98,
    });

    expect(prisma.bodyMetric.create).not.toHaveBeenCalled();
    expect(result).toEqual({ bodyMetric: existing, created: false });
  });

  it("creates a row when only the weight changed", async () => {
    prisma.bodyMetric.findFirst.mockResolvedValue(latest(180, 75));
    prisma.bodyMetric.create.mockResolvedValue(latest(180, 76));

    const result = await service.saveIfChanged("uuid-1", {
      heightCm: 180,
      weightKg: 76,
    });

    expect(prisma.bodyMetric.create).toHaveBeenCalledTimes(1);
    expect(result.created).toBe(true);
  });

  it.for([
    [
      "a height, with the weight copied",
      latest(180, 75),
      { heightCm: 181 },
      { heightCm: 181, weightKg: 75 },
    ],
    [
      "a weight, with the height copied",
      latest(180, 75),
      { weightKg: 76 },
      { heightCm: 180, weightKg: 76 },
    ],
    [
      "a first weight beside a saved height",
      latest(180, null),
      { weightKg: 75 },
      { heightCm: 180, weightKg: 75 },
    ],
    [
      "only a height when nothing was saved",
      null,
      { heightCm: 180 },
      { heightCm: 180, weightKg: null },
    ],
    [
      "only a weight when no height was saved",
      latest(null, 75),
      { weightKg: 76 },
      { heightCm: null, weightKg: 76 },
    ],
  ] as const)("saves %s", async ([_label, existing, input, expected]) => {
    prisma.bodyMetric.findFirst.mockResolvedValue(existing);

    await service.saveIfChanged("uuid-1", input);

    expect(prisma.bodyMetric.create).toHaveBeenCalledWith({
      data: { userId: 7, ...expected },
      select,
    });
  });

  it.for([
    ["height", latest(180, 75), { heightCm: 180.02 }],
    ["weight", latest(180, 75), { weightKg: 75 }],
    ["height without a weight", latest(180, null), { heightCm: 180 }],
  ] as const)(
    "creates nothing for an unchanged %s",
    async ([_label, existing, input]) => {
      prisma.bodyMetric.findFirst.mockResolvedValue(existing);

      const result = await service.saveIfChanged("uuid-1", input);

      expect(result).toEqual({ bodyMetric: existing, created: false });
      expect(prisma.bodyMetric.create).not.toHaveBeenCalled();
    },
  );
});
