import { Router } from "express";
import { checkoutPreview } from "../controller/order.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { previewSchema } from "../validation/order.schema.ts";

const router = Router();

router.post("/preview", authenticate, validate({ body: previewSchema }, checkoutPreview));

export default router;
