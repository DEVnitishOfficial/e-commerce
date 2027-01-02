import { Router } from "express";
import {
  chooseNewPassword,
  confirmAddress,
  forgotPassword,
  login,
  logout,
  refresh,
  register,
} from "../controller/auth.controller.ts";
import { authLimiter, confirmationLimiter, emailLimiter } from "../middleware/rateLimit.ts";
import validate from "../middleware/validate.ts";
import {
  confirmEmailSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "../validation/user.schema.ts";

const router = Router();

router.post("/signup", authLimiter, confirmationLimiter, validate({ body: signupSchema }, register));
router.post("/login", authLimiter, validate({ body: loginSchema }, login));
// These use the refresh cookie, so they also work after the access token has expired.
router.post("/refresh", refresh);
router.post("/logout", logout);
// These work without a login. The secret in the link from the email is the proof.
router.post("/forgot-password", emailLimiter, validate({ body: forgotPasswordSchema }, forgotPassword));
router.post("/reset-password", authLimiter, validate({ body: resetPasswordSchema }, chooseNewPassword));
router.post("/confirm-email", authLimiter, validate({ body: confirmEmailSchema }, confirmAddress));

export default router;
