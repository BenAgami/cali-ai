import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";

import type {
  RegisterValues,
  LoginValues,
  RefreshTokenValues,
  LogoutValues,
  SocialLoginValues,
} from "@repo/common";

import authService from "../services/authService";
import refreshTokenService from "../services/refreshTokenService";
import socialAuthService from "../services/socialAuthService";

/**
 * Register a new user
 * @route POST /api/auth/register
 */
export const registerUser = async (req: Request, res: Response) => {
  const { name, email, password } = req.body as RegisterValues;

  const { user, token, refreshToken } = await authService.register({
    name,
    email,
    password,
  });

  res.status(StatusCodes.CREATED).json({
    success: true,
    message: "User registered successfully",
    data: { user, token, refreshToken },
  });
};

/**
 * Login user
 * @route POST /api/auth/login
 */
export const loginUser = async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginValues;

  const { user, token, refreshToken } = await authService.login({
    email,
    password,
  });

  res.status(StatusCodes.OK).json({
    success: true,
    message: "User logged in successfully",
    data: { user, token, refreshToken },
  });
};

/**
 * Create a single-use nonce for a provider sign-in
 * @route POST /api/auth/nonce
 */
export const createAuthNonce = async (_req: Request, res: Response) => {
  const nonce = await socialAuthService.createNonce();

  res.status(StatusCodes.CREATED).json({
    success: true,
    message: "Nonce created",
    data: { nonce },
  });
};

/**
 * Sign in with a provider, creating the user on first sign-in
 * @route POST /api/auth/social
 */
export const socialLoginUser = async (req: Request, res: Response) => {
  const session = await socialAuthService.signIn(req.body as SocialLoginValues);

  res.status(StatusCodes.OK).json({
    success: true,
    message: "User signed in successfully",
    data: session,
  });
};

/**
 * Refresh access token using a valid refresh token
 * @route POST /api/auth/refresh
 */
export const refreshUserToken = async (req: Request, res: Response) => {
  const { refreshToken } = req.body as RefreshTokenValues;

  const session = await authService.refresh(refreshToken);

  res.status(StatusCodes.OK).json({
    success: true,
    message: "Token refreshed successfully",
    data: session,
  });
};

/**
 * Logout by revoking the refresh token
 * @route POST /api/auth/logout
 */
export const logoutUser = async (req: Request, res: Response) => {
  const { refreshToken } = req.body as LogoutValues;

  await refreshTokenService.revokeToken(refreshToken);

  res.status(StatusCodes.OK).json({
    success: true,
    message: "Logged out successfully",
  });
};
