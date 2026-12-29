import jwt from "jsonwebtoken";
import env from "./env.js";

const ALGORITHM = "HS256";

// Short-lived, because an access token cannot be cancelled. The refresh token gets a new one.
const generatejwtToken = (userId) =>
  jwt.sign({ userId }, env.JWT_SECRET, { algorithm: ALGORITHM, expiresIn: "15m" });

const verifyToken = (token) => jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });

export { generatejwtToken, verifyToken };
