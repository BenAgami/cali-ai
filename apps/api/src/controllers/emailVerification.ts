import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";

import type { ChangeEmailValues, ConfirmEmailValues } from "@repo/common";

import emailVerificationService from "../services/emailVerificationService";
import requireUserUuid from "../utils/requireUserUuid";

/**
 * Send a verification code to the user's current email
 * @route POST /api/auth/email-verification
 */
export const sendEmailVerificationCode = async (
  req: Request,
  res: Response,
) => {
  const userUuid = requireUserUuid(req, res);
  if (!userUuid) return;

  await emailVerificationService.sendCode(userUuid);

  res.status(StatusCodes.ACCEPTED).json({
    success: true,
    message: "Verification code sent",
  });
};

/**
 * Verify the user's email and return a new token pair
 * @route POST /api/auth/email-verification/confirm
 */
export const confirmEmail = async (req: Request, res: Response) => {
  const userUuid = requireUserUuid(req, res);
  if (!userUuid) return;

  const { code } = req.body as ConfirmEmailValues;
  const session = await emailVerificationService.confirmEmail(userUuid, code);

  res.status(StatusCodes.OK).json({
    success: true,
    message: "Email verified successfully",
    data: session,
  });
};

/**
 * Change an unverified user's email and send a code to it
 * @route PATCH /api/auth/email-verification/email
 */
export const changeUnverifiedEmail = async (req: Request, res: Response) => {
  const userUuid = requireUserUuid(req, res);
  if (!userUuid) return;

  const { email } = req.body as ChangeEmailValues;
  const result = await emailVerificationService.changeEmail(userUuid, email);

  res.status(StatusCodes.OK).json({
    success: true,
    message: "Email changed successfully",
    data: result,
  });
};
