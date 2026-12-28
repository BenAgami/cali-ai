import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";

import type {
  ConfirmPasswordResetValues,
  RequestPasswordResetValues,
} from "@repo/common";

import passwordResetService from "../services/passwordResetService";

/**
 * Send a password reset code if the account exists. The response goes out
 * before the lookup, so neither its content nor its timing gives that away.
 * A repeat within the resend cooldown gets the same response, but no code.
 * @route POST /api/auth/password-reset
 */
export const requestPasswordReset = (req: Request, res: Response) => {
  const { email } = req.body as RequestPasswordResetValues;

  res.status(StatusCodes.ACCEPTED).json({
    success: true,
    message: "If an account exists for this email, a code is on its way",
  });

  if (res.locals.isCodeSkipped === true) return;
  void passwordResetService.trySendCode(email);
};

/**
 * Set a new password with an emailed code and return a new token pair
 * @route POST /api/auth/password-reset/confirm
 */
export const confirmPasswordReset = async (req: Request, res: Response) => {
  const session = await passwordResetService.confirmReset(
    req.body as ConfirmPasswordResetValues,
  );

  res.status(StatusCodes.OK).json({
    success: true,
    message: "Password reset successfully",
    data: session,
  });
};
