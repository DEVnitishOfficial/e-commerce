import crypto from "node:crypto";
import type { ClientSession } from "mongoose";
import UserToken, { type TokenPurpose } from "../models/userToken.model.ts";
import AppError from "../utils/AppError.ts";
import type { DbSession, Id } from "../utils/types.ts";

const HOUR_MS = 60 * 60 * 1000;
const LIFETIME_MS: Record<TokenPurpose, number> = { RESET_PASSWORD: HOUR_MS, CONFIRM_EMAIL: 3 * 24 * HOUR_MS };

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

/** Gives back the secret for a link in an email. It cannot be read from the database again. */
const createUserToken = async (user: Id, purpose: TokenPurpose) => {
  const token = crypto.randomBytes(32).toString("base64url");
  await UserToken.create({ user, purpose, tokenHash: hash(token), expiresAt: new Date(Date.now() + LIFETIME_MS[purpose]) });
  return token;
};

/** The id of the user that got this secret by email. */
const findTokenOwner = async (token: string, purpose: TokenPurpose, session: DbSession = null) => {
  // MongoDB deletes old ones only about once a minute, so the time is checked here too.
  const found = await UserToken.findOne({ tokenHash: hash(token), purpose, expiresAt: { $gt: new Date() } })
    .session(session)
    .lean();
  if (!found) throw new AppError(400, "This link is too old or was already used");
  return found.user;
};

/** Every link of this kind that this user still has in their emails stops working. */
const endUserTokens = (user: Id, purpose: TokenPurpose, session: ClientSession) =>
  UserToken.deleteMany({ user, purpose }, { session });

export { createUserToken, endUserTokens, findTokenOwner };
