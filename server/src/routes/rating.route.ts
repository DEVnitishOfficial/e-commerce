import { Router } from "express";
import { createRatings, getProductsRatings } from "../controller/review.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { ratingSchema } from "../validation/review.schema.ts";

const router = Router();

router.post("/create", authenticate, validate({ body: ratingSchema }, createRatings));
router.get("/product/:productId", getProductsRatings);

export default router;
