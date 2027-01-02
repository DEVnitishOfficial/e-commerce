import { Router } from "express";
import {
  findProductByIds,
  getAllProduct,
  getBoughtWith,
  getChosenProducts,
  getFilters,
  getSimilar,
} from "../controller/product.controller.ts";
import validate from "../middleware/validate.ts";
import {
  filterValuesSchema,
  listProductsSchema,
  productIdSchema,
  productIdsSchema,
  searchProductsSchema,
} from "../validation/product.schema.ts";

const router = Router();

router.get("/", validate({ query: listProductsSchema }, getAllProduct));
// The same list and filters, but the "query" text is required.
router.get("/search", validate({ query: searchProductsSchema }, getAllProduct));
// What a customer can still filter by, for the same filters as the list.
router.get("/filters", validate({ query: filterValuesSchema }, getFilters));
// A few products at once, such as the ones a visitor looked at.
router.get("/by-ids", validate({ query: productIdsSchema }, getChosenProducts));
// Products like the given ones.
router.get("/similar", validate({ query: productIdsSchema }, getSimilar));
router.get("/id/:id", findProductByIds);
router.get("/id/:id/also-bought", validate({ params: productIdSchema }, getBoughtWith));

export default router;
