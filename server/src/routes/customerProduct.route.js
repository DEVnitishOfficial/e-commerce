import { Router } from "express";
import { findProductByIds, getAllProduct } from "../controller/product.controller.js";
import validate from "../middleware/validate.js";
import { listProductsSchema, searchProductsSchema } from "../validation/product.schema.js";

const router = Router();

router.get("/", validate({ query: listProductsSchema }), getAllProduct);
// The same list and filters, but the "query" text is required.
router.get("/search", validate({ query: searchProductsSchema }), getAllProduct);
router.get("/id/:id", findProductByIds);

export default router;
