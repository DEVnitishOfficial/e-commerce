import { Router } from "express";
import { cancelOwnReturn } from "../controller/return.controller.ts";
import authenticate from "../middleware/authenticate.ts";

// A return is made and listed below its order, see customerOrder.route.ts.
const router = Router();
router.use(authenticate);

router.put("/:id/cancel", cancelOwnReturn);

export default router;
