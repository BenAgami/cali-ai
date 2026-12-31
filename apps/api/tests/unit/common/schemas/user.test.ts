import { deleteAccountSchema, updateProfileSchema } from "@repo/common";

describe("deleteAccountSchema", () => {
  it("accepts a 6-digit code", () => {
    expect(deleteAccountSchema.safeParse({ code: "012345" }).success).toBe(
      true,
    );
  });

  it.for([
    [{ password: "SecurePassword123!" }],
    [{ code: "12345" }],
    [{ code: "12ab56" }],
    [{}],
  ])("rejects %j", ([body]) => {
    expect(deleteAccountSchema.safeParse(body).success).toBe(false);
  });
});

describe("updateProfileSchema", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-06-15T12:00:00.000Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.for([
    ["today", "2026-06-15"],
    ["an existing 29 February", "2008-02-29"],
    ["the last day of being 99", "1926-06-16"],
  ])("accepts a birth date that is %s", ([_label, birthDate]) => {
    expect(updateProfileSchema.parse({ birthDate })).toEqual({ birthDate });
  });

  it.for([
    ["tomorrow", "2026-06-16"],
    ["a 100th birthday", "1926-06-15"],
    ["a day that doesn't exist", "2010-02-30"],
    ["29 February in another year", "2010-02-29"],
    ["29 February in 1900", "1900-02-29"],
    ["a timestamp", "2000-01-01T00:00:00.000Z"],
    ["another format", "01/02/2000"],
    ["empty", ""],
    ["null", null],
  ])("rejects a birth date that is %s", ([_label, birthDate]) => {
    const result = updateProfileSchema.safeParse({ birthDate });

    expect(result.success).toBe(false);
    if (birthDate) expect(result.error?.message).not.toContain(birthDate);
  });

  it.for([["MALE"], ["FEMALE"], [null]])("accepts sex %s", ([sex]) => {
    expect(updateProfileSchema.parse({ sex })).toEqual({ sex });
  });

  it("rejects another sex value", () => {
    expect(updateProfileSchema.safeParse({ sex: "OTHER" }).success).toBe(false);
  });
});
