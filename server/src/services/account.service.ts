import bcrypt from "bcrypt";
import mongoose, { type ClientSession } from "mongoose";
import User, { type UserDocument } from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import passwordVersion from "../utils/passwordVersion.ts";
import type { PasswordChange, PasswordReset } from "../validation/user.schema.ts";
import type { Id } from "../utils/types.ts";
import { mayWriteTo, queueEmail } from "./email.service.ts";
import { endAllSessions } from "./session.service.ts";
import { hashPassword } from "./user.service.ts";
import { endUserTokens, findTokenOwner } from "./userToken.service.ts";

// Everything that can only be done by the owner of an account or of its email address.

const wrongPassword = () => new AppError(400, "Current password is incorrect");

// Whoever knew the old password is logged out everywhere, and old links for a new password stop working.
const savePassword = async (userId: Id, password: string, session: ClientSession, checkedVersion?: number) => {
  const user = await User.findById(userId).session(session);
  if (!user) throw new AppError(404, "This account no longer exists");
  // Someone else replaced the password after we checked the current one.
  if (checkedVersion !== undefined && checkedVersion !== passwordVersion(user)) throw wrongPassword();
  user.set({ password, passwordChangedAt: new Date() });
  await user.save({ session });
  await endAllSessions(userId, session);
  await endUserTokens(userId, "RESET_PASSWORD", session);
  await queueEmail("PASSWORD_CHANGED", { user: userId }, session);
  return user;
};

const changePassword = async (userId: Id, { currentPassword, newPassword }: PasswordChange) => {
  const user = await User.findById(userId).select("+password");
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    throw wrongPassword();
  }
  const password = await hashPassword(newPassword);
  return mongoose.connection.transaction((session) => savePassword(userId, password, session, passwordVersion(user)));
};

// Does the same for every address, so nobody can find out who has an account here.
const requestPasswordReset = async (email: string) => {
  if (await mayWriteTo(email, "PASSWORD_RESET")) await queueEmail("PASSWORD_RESET", { to: email });
};

const resetPassword = async ({ token, newPassword }: PasswordReset) => {
  // Before the slow part, so wrong links cost nothing.
  await findTokenOwner(token, "RESET_PASSWORD");
  const password = await hashPassword(newPassword);
  await mongoose.connection.transaction(async (session) => {
    // Of two requests with the same link, the second one finds it used.
    const user = await savePassword(await findTokenOwner(token, "RESET_PASSWORD", session), password, session);
    // The link came by email, so the address is right too.
    user.emailConfirmedAt ??= new Date();
    await user.save({ session });
  });
};

const requestEmailConfirmation = async ({ _id, email, emailConfirmedAt }: UserDocument) => {
  if (emailConfirmedAt) throw new AppError(409, "Your email address is already confirmed");
  if (!(await mayWriteTo(email, "CONFIRM_EMAIL"))) {
    throw new AppError(429, "We already sent you this email. Please look in your spam folder, or try again in an hour");
  }
  await queueEmail("CONFIRM_EMAIL", { user: _id, to: email });
};

// The link keeps working until it is too old. Some mail programs open links before the customer does.
const confirmEmail = async (token: string) => {
  const userId = await findTokenOwner(token, "CONFIRM_EMAIL");
  await User.updateOne({ _id: userId, emailConfirmedAt: null }, { emailConfirmedAt: new Date() });
};

export { changePassword, confirmEmail, requestEmailConfirmation, requestPasswordReset, resetPassword };
