import env from "../config/env.js";

const NAME = "refreshToken";
// httpOnly hides the cookie from page scripts. sameSite stops other websites from sending it.
const options = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/auth",
};

const readRefreshCookie = (req) => req.cookies?.[NAME];
const setRefreshCookie = (res, { refreshToken, expiresAt }) =>
  res.cookie(NAME, refreshToken, { ...options, expires: expiresAt });
const clearRefreshCookie = (res) => res.clearCookie(NAME, options);

export { readRefreshCookie, setRefreshCookie, clearRefreshCookie };
