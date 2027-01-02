import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import { rateLimit, type Options } from "express-rate-limit";
import env from "../config/env.ts";
import AppError from "../utils/AppError.ts";
import { currentUser } from "./authenticate.ts";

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

// Every request can send an email, so all of them count.
const emailLimiter = createLimiter({ limit: env.AUTH_RATE_LIMIT_MAX });

// Signing up again and again with invented addresses would use up what the email service sends in a day, and then
// nobody gets a link for a new password. Signing up itself still works, only without the email.
const confirmationLimiter = createLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  // Failed requests count too. Someone who hangs up before the answer still causes the email.
  limit: env.AUTH_RATE_LIMIT_MAX,
  handler: (req, res, next) => {
    res.locals.isOverEmailLimit = true;
    next();
  },
});
const isOverEmailLimit = (res: Response) => res.locals.isOverEmailLimit === true;

// Nobody may find secret codes by trying. Counted for each customer, and only when a code was refused.
const couponLimiter = createLimiter({
  limit: 30,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(currentUser(req)._id),
});

// A broken page in one browser must not fill the log.
const reportLimiter = createLimiter({ limit: 30 });

export { apiLimiter, authLimiter, confirmationLimiter, couponLimiter, emailLimiter, isOverEmailLimit, reportLimiter };
