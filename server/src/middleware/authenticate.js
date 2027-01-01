import { verifyToken } from "../config/jwtProvider.ts";
import User from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import asyncHandler from "../utils/asyncHandler.ts";

const invalidSession = () => new AppError(401, "Your session is invalid or has expired");

const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) throw new AppError(401, "Please log in");

  let payload;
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

  req.user = user;
  next();
});

export default authenticate;
