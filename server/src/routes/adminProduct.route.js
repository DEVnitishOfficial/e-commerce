import { Router } from "express";
import {
  createMultipleProducts,
  createProducts,
  deleteProducts,
  getProductCounts,
  getProductForShop,
  getProductsForShop,
  restoreProducts,
  updateProducts,
} from "../controller/product.controller.js";
import authenticate from "../middleware/authenticate.js";
import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";
import {
  createProductSchema,
  createProductsSchema,
  shopProductsSchema,
  updateProductSchema,
} from "../validation/product.schema.js";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: shopProductsSchema }), getProductsForShop);
// Before "/:id", which would take "counts" for an id.
router.get("/counts", getProductCounts);
router.get("/:id", getProductForShop);
router.post("/", validate({ body: createProductSchema }), createProducts);
router.post("/creates", validate({ body: createProductsSchema }), createMultipleProducts);
router.patch("/:id", validate({ body: updateProductSchema }), updateProducts);
router.put("/:id/restore", restoreProducts);
router.delete("/:id", deleteProducts);

export default router;
