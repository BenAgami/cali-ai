import type { LoggerOptions } from "pino";

const lines = vi.hoisted((): string[] => []);

vi.mock("pino", async (importOriginal) => {
  const { pino } = await importOriginal<typeof import("pino")>();
  return {
    default: (options: LoggerOptions) =>
      pino(
        { ...options, level: "error", transport: undefined },
        { write: (line: string) => void lines.push(line) },
      ),
  };
});

const { logger } = await import("../../../src/lib/logger");

beforeEach(() => {
  lines.length = 0;
});

describe("logger", () => {
  it("hides the job data ioredis attaches to a rejected command", () => {
    const job = JSON.stringify({
      to: "user@example.com",
      variables: { code: "123456" },
    });
    const err = Object.assign(new Error("OOM command not allowed"), {
      command: { name: "evalsha", args: ["sha", job] },
    });

    logger.error({ err }, "Failed to enqueue code email");

    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain("123456");
    expect(lines[0]).not.toContain("user@example.com");
    expect(JSON.parse(lines[0])).toMatchObject({
      err: {
        message: "OOM command not allowed",
        command: { name: "evalsha", args: "[REDACTED]" },
      },
    });
  });

  it("hides a new password", () => {
    const newPassword = "NewPassword123!";

    logger.error({ newPassword, body: { newPassword } }, "Reset failed");

    expect(lines[0]).not.toContain(newPassword);
  });

  it("hides a birth date", () => {
    const birthDate = "2012-03-04";

    logger.error({ birthDate, body: { birthDate } }, "Save failed");

    expect(lines[0]).not.toContain(birthDate);
  });

  it("keeps the error code", () => {
    const err = Object.assign(new Error("connect failed"), {
      code: "ECONNREFUSED",
    });

    logger.error({ err }, "Redis error");

    expect(JSON.parse(lines[0])).toMatchObject({
      err: { code: "ECONNREFUSED" },
    });
  });
});
