import { deleteAccountSchema } from "@repo/common";

describe("deleteAccountSchema", () => {
  it("accepts a password that breaks the sign-up strength rules", () => {
    expect(deleteAccountSchema.safeParse({ password: "weak" }).success).toBe(
      true,
    );
  });

  it.for([[{ password: "" }], [{}]])("rejects %j", ([body]) => {
    expect(deleteAccountSchema.safeParse(body).success).toBe(false);
  });
});
