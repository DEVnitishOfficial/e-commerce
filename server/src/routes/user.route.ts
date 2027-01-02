import { Router } from "express";
import {
  getAllUsers,
  getUserProfile,
  sendConfirmation,
  updateUserPassword,
  updateUserProfile,
} from "../controller/user.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import { authLimiter, confirmationLimiter } from "../middleware/rateLimit.ts";
import requireAdmin from "../middleware/requireAdmin.ts";
import validate from "../middleware/validate.ts";
import { changePasswordSchema, listUsersSchema, updateProfileSchema } from "../validation/user.schema.ts";

const router = Router();
router.use(authenticate);

router.get("/profile", getUserProfile);
router.patch("/profile", validate({ body: updateProfileSchema }, updateUserProfile));
router.put("/password", authLimiter, validate({ body: changePasswordSchema }, updateUserPassword));
// Sends the link for confirming the email address again.
router.post("/email-confirmation", confirmationLimiter, sendConfirmation);
router.get("/allusers", requireAdmin, validate({ query: listUsersSchema }, getAllUsers));

export default router;
