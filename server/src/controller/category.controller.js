import { getCategoryTree } from "../services/category.service.js";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";

const getCategories = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Categories fetched", data: await getCategoryTree() });
});

export { getCategories };
