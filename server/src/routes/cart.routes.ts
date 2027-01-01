import { Router } from "express";
import { addCartItems, emptyCart, findUserCarts } from "../controller/cart.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { addCartItemSchema } from "../validation/cart.schema.ts";

const router = Router();
router.use(authenticate);

router.get("/", findUserCarts);
router.put("/add", validate({ body: addCartItemSchema }, addCartItems));
router.delete("/", emptyCart);

export default router;
