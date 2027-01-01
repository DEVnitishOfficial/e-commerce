import type { NextFunction, Request, Response } from "express";
import { verifyToken, type AccessToken } from "../config/jwtProvider.ts";
import User, { type UserDocument } from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";

declare global {
  namespace Express {
    interface Request {
      /** Set by authenticate. Read it with currentUser. */
      user?: UserDocument;
    }
  }
}

const invalidSession = () => new AppError(401, "Your session is invalid or has expired");

const findUser = async (authorization: string | undefined) => {
  const [scheme, token] = authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) throw new AppError(401, "Please log in");

  let payload: AccessToken;
  try {
    payload = verifyToken(token);
  } catch {
    throw invalidSession();
  }

  const user = await User.findById(payload.userId);
  if (!user) throw invalidSession();

  // Tokens from before a password change stop working. "iat" is in whole seconds.
  const changedAt = Math.floor((user.passwordChangedAt?.getTime() ?? 0) / 1000);
  if (payload.iat < changedAt) throw invalidSession();

  return user;
};

// Generic, so it fits before every handler, whatever that handler expects in the request.
const authenticate = async <Params, ResBody, Body, Query>(
  req: Request<Params, ResBody, Body, Query>,
  res: Response<ResBody>,
  next: NextFunction
) => {
  try {
    req.user = await findUser(req.headers.authorization);
    next();
  } catch (error) {
    next(error);
  }
};

/** The logged-in customer. A route that forgot "authenticate" answers 401 here, and never works for nobody. */
const currentUser = ({ user }: { user?: UserDocument }) => {
  if (!user) throw new AppError(401, "Please log in");
  return user;
};

export { currentUser };
export default authenticate;
