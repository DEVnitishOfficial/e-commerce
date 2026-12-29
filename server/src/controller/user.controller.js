import { changePassword, getAllUser, toPublicUser, updateProfile } from "../services/user.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";
import { startSession } from "./auth.controller.js";

const getUserProfile = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Profile fetched", data: toPublicUser(req.user) });
});

const updateUserProfile = asyncHandler(async (req, res) => {
  const user = await updateProfile(req.user, req.body);
  sendSuccess(res, { message: "Profile updated", data: toPublicUser(user) });
});

// Logs out every device, then starts a new session for this one.
const updateUserPassword = asyncHandler(async (req, res) => {
  await changePassword(req.user._id, req.body);
  sendSuccess(res, { message: "Password changed", data: await startSession(res, req.user) });
});

const getAllUsers = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Users fetched", data: await getAllUser(req.query) });
});

export { getAllUsers, getUserProfile, updateUserPassword, updateUserProfile };
