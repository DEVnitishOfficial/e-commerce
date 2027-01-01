import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { rateLimit, type Options } from "express-rate-limit";
import env from "../config/env.ts";
import AppError from "../utils/AppError.ts";

const createLimiter = (options: Partial<Options>) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(429, "Too many requests. Please try again later")),
    ...options,
  });

const customerLimiter = createLimiter({ limit: env.RATE_LIMIT_MAX });
const websiteLimiter = createLimiter({ limit: env.WEBSITE_RATE_LIMIT_MAX });

const hash = (text: string) => createHash("sha256").update(text).digest();
const isWebsite = (req: Request) =>
  env.WEBSITE_KEY !== undefined && timingSafeEqual(hash(req.get("x-website-key") ?? ""), hash(env.WEBSITE_KEY));

const apiLimiter: RequestHandler = (req, res, next) => (isWebsite(req) ? websiteLimiter : customerLimiter)(req, res, next);

// Counts only failed attempts, so normal logins never use up the limit.
const authLimiter = createLimiter({ limit: env.AUTH_RATE_LIMIT_MAX, skipSuccessfulRequests: true });

// A broken page in one browser must not fill the log.
const reportLimiter = createLimiter({ limit: 30 });

export { apiLimiter, authLimiter, reportLimiter };
