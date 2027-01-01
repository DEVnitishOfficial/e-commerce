import type { CookieOptions, Request, Response } from "express";
import env from "../config/env.ts";

const NAME = "refreshToken";
// httpOnly hides the cookie from page scripts. sameSite stops other websites from sending it.
const options: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/auth",
};

const readRefreshCookie = (req: Pick<Request, "cookies">): string | undefined => req.cookies?.[NAME];
const setRefreshCookie = (
  res: Response,
  { refreshToken, expiresAt }: { refreshToken: string; expiresAt: Date }
) =>
  res.cookie(NAME, refreshToken, { ...options, expires: expiresAt });
const clearRefreshCookie = (res: Response) => res.clearCookie(NAME, options);

export { readRefreshCookie, setRefreshCookie, clearRefreshCookie };
