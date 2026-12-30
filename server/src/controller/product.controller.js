import {
  createMultipleProduct,
  createProduct,
  deleteProduct,
  findProductById,
  getAllProducts,
  getFilterValues,
  updateProduct,
} from "../services/product.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const createProducts = asyncHandler(async (req, res) => {
  sendSuccess(res, { status: 201, message: "Product created", data: await createProduct(req.body) });
});

const createMultipleProducts = asyncHandler(async (req, res) => {
  const products = await createMultipleProduct(req.body);
  sendSuccess(res, { status: 201, message: "Products created", data: products });
});

const updateProducts = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Product updated", data: await updateProduct(req.params.id, req.body) });
});

const deleteProducts = asyncHandler(async (req, res) => {
  await deleteProduct(req.params.id);
  sendSuccess(res, { message: "Product deleted" });
});

const findProductByIds = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Product fetched", data: await findProductById(req.params.id) });
});

const getAllProduct = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Products fetched", data: await getAllProducts(req.query) });
});

const getFilters = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Filters fetched", data: await getFilterValues(req.query) });
});

export {
  createProducts,
  deleteProducts,
  updateProducts,
  findProductByIds,
  getAllProduct,
  getFilters,
  createMultipleProducts,
};
