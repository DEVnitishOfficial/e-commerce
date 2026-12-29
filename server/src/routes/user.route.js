import { Router } from "express";
import {
  getAllUsers,
  getUserProfile,
  updateUserPassword,
  updateUserProfile,
} from "../controller/user.controller.js";
import authenticate from "../middleware/authenticate.js";
import { authLimiter } from "../middleware/rateLimit.js";
import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";
import { paginationSchema } from "../validation/common.js";
import { changePasswordSchema, updateProfileSchema } from "../validation/user.schema.js";

const router = Router();
router.use(authenticate);

router.get("/profile", getUserProfile);
router.patch("/profile", validate({ body: updateProfileSchema }), updateUserProfile);
router.put("/password", authLimiter, validate({ body: changePasswordSchema }), updateUserPassword);
router.get("/allusers", requireAdmin, validate({ query: paginationSchema }), getAllUsers);

export default router;
