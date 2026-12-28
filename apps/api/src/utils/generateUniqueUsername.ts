import { getPrismaClient } from "@repo/db";

import { ConflictError } from "../errors";

const MAX_USERNAME_ATTEMPTS = 10;

const generateRandomDigits = (length: number): string =>
  Math.floor(Math.random() * Math.pow(10, length))
    .toString()
    .padStart(length, "0");

export const generateUniqueUsername = async (
  baseUsername: string,
): Promise<string> => {
  for (let attempt = 0; attempt < MAX_USERNAME_ATTEMPTS; attempt++) {
    const username = `${baseUsername}${generateRandomDigits(4)}`;
    const existing = await getPrismaClient().user.findUnique({
      where: { username },
    });
    if (!existing) return username;
  }
  throw new ConflictError(
    "Unable to generate a unique username. Please try again.",
  );
};
