export const AUTH_MESSAGES = {
  nameRequired: "Enter your full name.",
  nameInvalid:
    "Your name can only contain letters, spaces, hyphens and apostrophes.",
  emailInvalid: "Enter a valid email, like you@example.com.",
  emailCodeInvalid: "Enter the 6-digit code.",
  passwordRequired: "Enter your password.",
  passwordTooShort: (n: number) => `Password must be at least ${n} characters`,
  passwordTooLong: (n: number) =>
    `Password must be at most ${n} characters. Accented letters and emoji count as more than one.`,
  passwordUppercase: "Password must contain at least one uppercase letter.",
  passwordLowercase: "Password must contain at least one lowercase letter.",
  passwordNumber: "Password must contain at least one number.",
  passwordSpecialChar: "Password must contain at least one special character.",
} as const;
