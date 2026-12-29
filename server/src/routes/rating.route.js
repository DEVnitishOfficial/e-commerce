import { Router } from "express";
import { createRatings, getProductsRatings } from "../controller/review.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { ratingSchema } from "../validation/review.schema.js";

const router = Router();

router.post("/create", authenticate, validate({ body: ratingSchema }), createRatings);
router.get("/product/:productId", getProductsRatings);

export default router;
