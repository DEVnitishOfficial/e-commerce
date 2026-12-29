import { Router } from "express";
import { checkoutPreview } from "../controller/order.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { previewSchema } from "../validation/order.schema.js";

const router = Router();

router.post("/preview", authenticate, validate({ body: previewSchema }), checkoutPreview);

export default router;
