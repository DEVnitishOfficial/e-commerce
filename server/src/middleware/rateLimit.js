import { rateLimit } from "express-rate-limit";
import env from "../config/env.js";
import AppError from "../utils/AppError.js";

const createLimiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(429, "Too many requests. Please try again later")),
    ...options,
  });

const apiLimiter = createLimiter({ limit: env.RATE_LIMIT_MAX });

// Counts only failed attempts, so normal logins never use up the limit.
const authLimiter = createLimiter({ limit: env.AUTH_RATE_LIMIT_MAX, skipSuccessfulRequests: true });

export { apiLimiter, authLimiter };
