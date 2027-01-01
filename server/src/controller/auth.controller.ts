import type { Response } from "express";
import { generatejwtToken } from "../config/jwtProvider.ts";
import type { UserDocument } from "../models/user.model.ts";
import { createSession, endSession, rotateSession } from "../services/session.service.ts";
import { checkCredentials, createUser, toPublicUser } from "../services/user.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from "../utils/refreshCookie.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest } from "../utils/types.ts";
import type { Login, NewUser } from "../validation/user.schema.ts";

const startSession = async (res: Response, user: UserDocument) => {
  setRefreshCookie(res, await createSession(user._id));
  return { jwt: generatejwtToken(user._id), user: toPublicUser(user) };
};

const register = asyncHandler(async (req: ApiRequest<unknown, NewUser>, res) => {
  const user = await createUser(req.body);
  sendSuccess(res, { status: 201, message: "Registered successfully", data: await startSession(res, user) });
});

const login = asyncHandler(async (req: ApiRequest<unknown, Login>, res) => {
  const user = await checkCredentials(req.body);
  sendSuccess(res, { message: "Logged in successfully", data: await startSession(res, user) });
});

const refresh = asyncHandler(async (req, res) => {
  const session = await rotateSession(readRefreshCookie(req));
  setRefreshCookie(res, session);
  sendSuccess(res, { message: "Session refreshed", data: { jwt: generatejwtToken(session.userId) } });
});

const logout = asyncHandler(async (req, res) => {
  await endSession(readRefreshCookie(req));
  clearRefreshCookie(res);
  sendSuccess(res, { message: "Logged out" });
});

export { register, login, refresh, logout, startSession };
