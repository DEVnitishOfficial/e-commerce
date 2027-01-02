import crypto from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import env from "../config/env.ts";
import Session, { type SessionDocument } from "../models/session.model.ts";
import AppError from "../utils/AppError.ts";
import type { Id } from "../utils/types.ts";

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
// Two browser tabs may refresh at the same moment, or a page may close before the new token arrives.
// That is not theft.
const REUSE_GRACE_MS = 10 * 1000;

const hash = (secret: string) => crypto.createHash("sha256").update(secret).digest("hex");
const newSecret = () => crypto.randomBytes(32).toString("base64url");
// The next token is calculated from the last one, so asking twice gives the same answer. Only the server can do it.
const nextSecret = (id: string, secret: string) =>
  crypto.createHmac("sha256", env.JWT_SECRET).update(`refresh-token:${id}.${secret}`).digest("base64url");
const newExpiry = () => new Date(Date.now() + SESSION_LIFETIME_MS);
const invalidSession = () => new AppError(401, "Your session is invalid or has expired");

// A refresh token is "<session id>.<random secret>".
const parseToken = (token: string | undefined) => {
  const [id, secret, extra] = typeof token === "string" ? token.split(".") : [];
  if (!id || !secret || extra !== undefined || !mongoose.isObjectIdOrHexString(id)) return null;
  return { id, secret, tokenHash: hash(secret) };
};

const createSession = async (userId: Id) => {
  const secret = newSecret();
  const session = await Session.create({ user: userId, tokenHash: hash(secret), expiresAt: newExpiry() });
  return { refreshToken: `${session.id}.${secret}`, expiresAt: session.expiresAt };
};

// Swaps the refresh token for a new one. For a few seconds, the old token gives that same new one again.
const rotateSession = async (refreshToken: string | undefined) => {
  const parsed = parseToken(refreshToken);
  if (!parsed) throw invalidSession();
  const { id, tokenHash } = parsed;

  const secret = nextSecret(id, parsed.secret);
  const result = (session: SessionDocument) => ({
    userId: session.user,
    refreshToken: `${id}.${secret}`,
    expiresAt: session.expiresAt,
  });
  const session = await Session.findOneAndUpdate(
    { _id: id, tokenHash, expiresAt: { $gt: new Date() } },
    { tokenHash: hash(secret), previousTokenHash: tokenHash, rotatedAt: new Date(), expiresAt: newExpiry() },
    { returnDocument: "after" }
  );
  if (session) return result(session);

  const current = await Session.findById(id);
  const rotatedAt = current?.rotatedAt?.getTime() ?? 0;
  if (current?.previousTokenHash === tokenHash && Date.now() - rotatedAt < REUSE_GRACE_MS) return result(current);

  // An old token came back, so someone may have copied it. End the session for both sides.
  await Session.deleteOne({ _id: id });
  throw invalidSession();
};

const endSession = async (refreshToken: string | undefined) => {
  const parsed = parseToken(refreshToken);
  if (!parsed) return;
  const { id, tokenHash } = parsed;
  await Session.deleteOne({ _id: id, $or: [{ tokenHash }, { previousTokenHash: tokenHash }] });
};

const endAllSessions = (userId: Id, session: ClientSession) => Session.deleteMany({ user: userId }, { session });

export { createSession, rotateSession, endSession, endAllSessions };
