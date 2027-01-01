import { Router } from "express";
import {
  addToWishlist,
  getSavedIds,
  getWishlist,
  removeFromWishlist,
} from "../controller/wishlist.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { paginationSchema, productParams } from "../validation/common.ts";

const router = Router();
router.use(authenticate);

router.get("/", validate({ query: paginationSchema }, getWishlist));
router.get("/ids", getSavedIds);
router.put("/:productId", validate({ params: productParams }, addToWishlist));
router.delete("/:productId", validate({ params: productParams }, removeFromWishlist));

export default router;
