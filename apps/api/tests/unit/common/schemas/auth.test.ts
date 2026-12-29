import {
  confirmPasswordResetSchema,
  loginSchema,
  registerSchema,
  requestPasswordResetSchema,
} from "@repo/common";

const email = "user@example.com";
const PREFIX = "Aa1!";

const isAccepted = {
  register: (password: string) =>
    registerSchema.safeParse({ name: "Test User", email, password }).success,
  reset: (newPassword: string) =>
    confirmPasswordResetSchema.safeParse({ email, code: "123456", newPassword })
      .success,
  login: (password: string) =>
    loginSchema.safeParse({ email, password }).success,
};

describe("password length", () => {
  it.each(["register", "reset"] as const)(
    "limits a new password to 72 bytes on %s",
    (form) => {
      expect(isAccepted[form](PREFIX + "x".repeat(68))).toBe(true);
      expect(isAccepted[form](PREFIX + "x".repeat(69))).toBe(false);
      expect(isAccepted[form](PREFIX + "é".repeat(34))).toBe(true);
      expect(isAccepted[form](PREFIX + "é".repeat(35))).toBe(false);
    },
  );

  it("still lets a longer existing password sign in", () => {
    expect(isAccepted.login(PREFIX + "x".repeat(100))).toBe(true);
  });
});

describe("email length", () => {
  it("accepts 254 characters and rejects 255", () => {
    const domain = `@${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.com`;
    const emailOfLength = (length: number) =>
      "x".repeat(length - domain.length) + domain;
    const isAccepted = (value: string) =>
      requestPasswordResetSchema.safeParse({ email: value }).success;

    expect(isAccepted(emailOfLength(254))).toBe(true);
    expect(isAccepted(emailOfLength(255))).toBe(false);
  });
});

describe("login password", () => {
  it("only has to be filled in", () => {
    expect(isAccepted.login("x")).toBe(true);
    expect(isAccepted.login("")).toBe(false);
  });
});

describe("full name", () => {
  const parseName = (name: string) => registerSchema.shape.name.safeParse(name);

  it.for([
    "Ben",
    "Ben Levi",
    "Jean-Luc Picard",
    "Sinéad O'Connor",
    "Sinéad O’Connor",
    "Zoe\u0308 Kravitz",
    "בן לוי",
    "ג׳ורג׳ בן־דוד",
    "Мария Иванова",
    "محمد علي",
    "علی‌رضا",
    "王小明",
    "प्रिया शर्मा",
  ])("accepts %j", (name) => {
    expect(parseName(name).success).toBe(true);
  });

  it.for([
    "",
    "   ",
    "-",
    "'",
    "Ben1",
    "ben@example.com",
    "<b>Ben</b>",
    "Ben 😀",
  ])("rejects %j", (name) => {
    expect(parseName(name).success).toBe(false);
  });

  it("removes spaces around the name", () => {
    expect(parseName("  Ben Levi ").data).toBe("Ben Levi");
  });
});
