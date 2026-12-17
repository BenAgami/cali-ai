/** Every avatar a user uploads is stored under this prefix in R2. */
export const avatarKeyPrefix = (userUuid: string): string =>
  `avatars/${userUuid}/`;
