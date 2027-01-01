import { Router } from "express";
import { removeCartItems, updateCartItems } from "../controller/cart.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { updateCartItemSchema } from "../validation/cart.schema.ts";

const router = Router();
router.use(authenticate);

router.patch("/:id", validate({ body: updateCartItemSchema }), updateCartItems);
router.delete("/:id", removeCartItems);

export default router;
