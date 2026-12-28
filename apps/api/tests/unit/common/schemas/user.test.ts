import { deleteAccountSchema } from "@repo/common";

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
