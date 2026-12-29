import { Router } from "express";
import { addCartItems, emptyCart, findUserCarts } from "../controller/cart.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { addCartItemSchema } from "../validation/cart.schema.js";

const router = Router();
router.use(authenticate);

router.get("/", findUserCarts);
router.put("/add", validate({ body: addCartItemSchema }), addCartItems);
router.delete("/", emptyCart);

export default router;
