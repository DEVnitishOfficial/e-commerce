import type { Response } from "express";
import { generatejwtToken } from "../config/jwtProvider.ts";
import { isOverEmailLimit } from "../middleware/rateLimit.ts";
import type { UserDocument } from "../models/user.model.ts";
import { confirmEmail, requestPasswordReset, resetPassword } from "../services/account.service.ts";
import { createSession, endSession, rotateSession } from "../services/session.service.ts";
import { checkCredentials, createUser, toPublicUser } from "../services/user.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from "../utils/refreshCookie.ts";
import passwordVersion from "../utils/passwordVersion.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest } from "../utils/types.ts";
import type {
  EmailProof,
  ForgottenPassword,
  Login,
  NewUser,
  PasswordReset,
} from "../validation/user.schema.ts";

const startSession = async (res: Response, user: UserDocument) => {
  setRefreshCookie(res, await createSession(user));
  return { jwt: generatejwtToken(user._id, passwordVersion(user)), user: toPublicUser(user) };
};

const register = asyncHandler(async (req: ApiRequest<unknown, NewUser>, res) => {
  const user = await createUser(req.body, { withEmail: !isOverEmailLimit(res) });
  sendSuccess(res, { status: 201, message: "Registered successfully", data: await startSession(res, user) });
});

const login = asyncHandler(async (req: ApiRequest<unknown, Login>, res) => {
  const user = await checkCredentials(req.body);
  sendSuccess(res, { message: "Logged in successfully", data: await startSession(res, user) });
});

const refresh = asyncHandler(async (req, res) => {
  const session = await rotateSession(readRefreshCookie(req));
  setRefreshCookie(res, session);
  const jwt = generatejwtToken(session.userId, session.passwordVersion);
  sendSuccess(res, { message: "Session refreshed", data: { jwt } });
});

const logout = asyncHandler(async (req, res) => {
  await endSession(readRefreshCookie(req));
  clearRefreshCookie(res);
  sendSuccess(res, { message: "Logged out" });
});

// The same answer for every address, so nobody can find out who has an account here.
const forgotPassword = asyncHandler(async (req: ApiRequest<unknown, ForgottenPassword>, res) => {
  await requestPasswordReset(req.body.email);
  sendSuccess(res, { message: "If this address has an account, an email is on its way" });
});

// Does not log in. Someone else may be using this browser.
const chooseNewPassword = asyncHandler(async (req: ApiRequest<unknown, PasswordReset>, res) => {
  await resetPassword(req.body);
  sendSuccess(res, { message: "Password changed. Please log in" });
});

const confirmAddress = asyncHandler(async (req: ApiRequest<unknown, EmailProof>, res) => {
  await confirmEmail(req.body.token);
  sendSuccess(res, { message: "Email address confirmed" });
});

export { forgotPassword, chooseNewPassword, confirmAddress, register, login, refresh, logout, startSession };
