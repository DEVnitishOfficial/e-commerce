import { Router } from "express";
import { showDashboard } from "../controller/dashboard.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import requireAdmin from "../middleware/requireAdmin.ts";
import validate from "../middleware/validate.ts";
import { dashboardSchema } from "../validation/dashboard.schema.ts";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: dashboardSchema }, showDashboard));

export default router;
