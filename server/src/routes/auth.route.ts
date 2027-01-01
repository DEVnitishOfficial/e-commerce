import { Router } from "express";
import { login, logout, refresh, register } from "../controller/auth.controller.ts";
import { authLimiter } from "../middleware/rateLimit.ts";
import validate from "../middleware/validate.ts";
import { loginSchema, signupSchema } from "../validation/user.schema.ts";

const router = Router();

router.post("/signup", authLimiter, validate({ body: signupSchema }, register));
router.post("/login", authLimiter, validate({ body: loginSchema }, login));
// These use the refresh cookie, so they also work after the access token has expired.
router.post("/refresh", refresh);
router.post("/logout", logout);

export default router;
