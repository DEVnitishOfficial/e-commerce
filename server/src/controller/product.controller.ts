import { getAlsoBought, getProductsByIds, getSimilarProducts } from "../services/recommendation.service.ts";
import {
  countShopProducts,
  createMultipleProduct,
  createProduct,
  deleteProduct,
  findProductById,
  getAllProducts,
  getFilterValues,
  getShopProduct,
  getShopProducts,
  restoreProduct,
  updateProduct,
} from "../services/product.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type {
  NewProduct,
  ProductChanges,
  ProductIds,
  ProductQuery,
  ShopProductQuery,
} from "../validation/product.schema.ts";

const createProducts = asyncHandler(async (req: ApiRequest<unknown, NewProduct>, res) => {
  sendSuccess(res, { status: 201, message: "Product created", data: await createProduct(req.body) });
});

const createMultipleProducts = asyncHandler(async (req: ApiRequest<unknown, NewProduct[]>, res) => {
  const products = await createMultipleProduct(req.body);
  sendSuccess(res, { status: 201, message: "Products created", data: products });
});

const updateProducts = asyncHandler(async (req: ApiRequest<WithId, ProductChanges>, res) => {
  sendSuccess(res, { message: "Product updated", data: await updateProduct(req.params.id, req.body) });
});

const deleteProducts = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Product deleted", data: await deleteProduct(req.params.id) });
});

const findProductByIds = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Product fetched", data: await findProductById(req.params.id) });
});

const getAllProduct = asyncHandler(async (req: ApiRequest<unknown, unknown, ProductQuery>, res) => {
  sendSuccess(res, { message: "Products fetched", data: await getAllProducts(req.query) });
});

const getChosenProducts = asyncHandler(async (req: ApiRequest<unknown, unknown, ProductIds>, res) => {
  sendSuccess(res, { message: "Products fetched", data: await getProductsByIds(req.query.ids) });
});

const getSimilar = asyncHandler(async (req: ApiRequest<unknown, unknown, ProductIds>, res) => {
  sendSuccess(res, { message: "Similar products fetched", data: await getSimilarProducts(req.query.ids) });
});

const getBoughtWith = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Products fetched", data: await getAlsoBought(req.params.id) });
});

const getFilters = asyncHandler(async (req: ApiRequest<unknown, unknown, ProductQuery>, res) => {
  sendSuccess(res, { message: "Filters fetched", data: await getFilterValues(req.query) });
});

const getProductsForShop = asyncHandler(async (req: ApiRequest<unknown, unknown, ShopProductQuery>, res) => {
  sendSuccess(res, { message: "Products fetched", data: await getShopProducts(req.query) });
});

const getProductCounts = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Counts fetched", data: await countShopProducts() });
});

const getProductForShop = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Product fetched", data: await getShopProduct(req.params.id) });
});

const restoreProducts = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Product is on sale again", data: await restoreProduct(req.params.id) });
});

export {
  getProductsForShop,
  getProductCounts,
  getProductForShop,
  restoreProducts,
  createProducts,
  deleteProducts,
  updateProducts,
  findProductByIds,
  getAllProduct,
  getChosenProducts,
  getSimilar,
  getBoughtWith,
  getFilters,
  createMultipleProducts,
};
