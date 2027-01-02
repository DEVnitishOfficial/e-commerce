import { currentUser } from "../middleware/authenticate.ts";
import { isOverEmailLimit } from "../middleware/rateLimit.ts";
import { changePassword, requestEmailConfirmation } from "../services/account.service.ts";
import { getAllUser, toPublicUser, updateProfile } from "../services/user.service.ts";
import AppError from "../utils/AppError.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest } from "../utils/types.ts";
import type { PasswordChange, ProfileChanges, UserQuery } from "../validation/user.schema.ts";
import { startSession } from "./auth.controller.ts";

const getUserProfile = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Profile fetched", data: toPublicUser(currentUser(req)) });
});

const updateUserProfile = asyncHandler(async (req: ApiRequest<unknown, ProfileChanges>, res) => {
  const user = await updateProfile(currentUser(req), req.body);
  sendSuccess(res, { message: "Profile updated", data: toPublicUser(user) });
});

// Logs out every device, then starts a new session for this one.
const updateUserPassword = asyncHandler(async (req: ApiRequest<unknown, PasswordChange>, res) => {
  const user = await changePassword(currentUser(req)._id, req.body);
  sendSuccess(res, { message: "Password changed", data: await startSession(res, user) });
});

const sendConfirmation = asyncHandler(async (req, res) => {
  if (isOverEmailLimit(res)) throw new AppError(429, "Too many requests. Please try again later");
  await requestEmailConfirmation(currentUser(req));
  sendSuccess(res, { message: "We sent you an email" });
});

const getAllUsers = asyncHandler(async (req: ApiRequest<unknown, unknown, UserQuery>, res) => {
  sendSuccess(res, { message: "Users fetched", data: await getAllUser(req.query) });
});

export { sendConfirmation, getAllUsers, getUserProfile, updateUserPassword, updateUserProfile };
