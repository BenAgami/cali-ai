import userService from "../../services/userService";
import type MyJwtPayload from "../../types/myJwtPayload";

/**
 * A token stays valid until it expires, even after its user is deleted or
 * signed out everywhere, so the user is looked up on every request.
 */
export const isCurrentToken = async ({
  sub,
  sessionVersion = 0,
}: MyJwtPayload): Promise<boolean> =>
  sub !== undefined &&
  (await userService.isCurrentSession(sub, sessionVersion));
