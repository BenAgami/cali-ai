import {
  isPasswordRuleMet,
  PASSWORD_RULES,
  registerSchema,
  type PasswordRule,
} from "@repo/common";

const VALID_PASSWORD = "Pullup#2026";

const metRules = (password: string): PasswordRule[] =>
  PASSWORD_RULES.filter((rule) => isPasswordRuleMet(rule, password));

describe("isPasswordRuleMet", () => {
  it.for<[string, PasswordRule[]]>([
    ["", []],
    ["pullup", ["lowercase"]],
    ["PULLUP", ["uppercase"]],
    ["1234567", ["number"]],
    ["12345678", ["length", "number"]],
    ["#", ["symbol"]],
    [VALID_PASSWORD, [...PASSWORD_RULES]],
  ])("finds the rules that %j meets", ([password, expected]) => {
    expect(metRules(password)).toEqual(expected);
  });

  it.for([
    VALID_PASSWORD,
    "Pull#26",
    "pullup#2026",
    "PULLUP#2026",
    "Pullup#Pullup",
    "Pullup2026",
  ])("agrees with the register schema on %j", (password) => {
    const { success } = registerSchema.shape.password.safeParse(password);

    expect(metRules(password).length === PASSWORD_RULES.length).toBe(success);
  });
});
