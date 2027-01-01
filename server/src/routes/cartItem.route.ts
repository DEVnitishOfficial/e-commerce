import { Router } from "express";
import { removeCartItems, updateCartItems } from "../controller/cart.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { updateCartItemSchema } from "../validation/cart.schema.ts";

const router = Router();
router.use(authenticate);

router.patch("/:id", validate({ body: updateCartItemSchema }, updateCartItems));
router.delete("/:id", removeCartItems);

export default router;
