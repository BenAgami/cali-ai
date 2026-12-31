/** What a user may have saved, and no sign-in response may return. */
export const PERSONAL_DETAILS = {
  birthDate: new Date("1998-04-23"),
  sex: "FEMALE",
} as const;

export const expectOnlySessionFields = (user: Record<string, unknown>) => {
  expect(Object.keys(user).sort()).toEqual([
    "createdAt",
    "email",
    "fullName",
    "id",
    "isEmailVerified",
    "role",
    "username",
    "uuid",
  ]);
};
