import { Router } from "express";
import { findProductByIds, getAllProduct, getFilters } from "../controller/product.controller.ts";
import validate from "../middleware/validate.ts";
import { filterValuesSchema, listProductsSchema, searchProductsSchema } from "../validation/product.schema.ts";

const router = Router();

router.get("/", validate({ query: listProductsSchema }, getAllProduct));
// The same list and filters, but the "query" text is required.
router.get("/search", validate({ query: searchProductsSchema }, getAllProduct));
// What a customer can still filter by, for the same filters as the list.
router.get("/filters", validate({ query: filterValuesSchema }, getFilters));
router.get("/id/:id", findProductByIds);

export default router;
