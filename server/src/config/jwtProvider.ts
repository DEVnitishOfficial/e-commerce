import jwt from "jsonwebtoken";
import type { Id } from "../utils/types.ts";
import env from "./env.ts";

type AccessToken = { userId: string; passwordVersion: number; iat: number; exp: number };

const ALGORITHM = "HS256";

// Short-lived, because an access token cannot be cancelled. The refresh token gets a new one.
const generatejwtToken = (userId: Id, passwordVersion: number) =>
  jwt.sign({ userId: String(userId), passwordVersion }, env.JWT_SECRET, { algorithm: ALGORITHM, expiresIn: "15m" });

// Throws when the token is not ours or is too old. So whatever it returns has the content we signed above.
const verifyToken = (token: string) =>
  jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] }) as AccessToken;

export type { AccessToken };
export { generatejwtToken, verifyToken };
