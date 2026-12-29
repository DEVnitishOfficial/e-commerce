import { getCategoryTree } from "../services/category.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const getCategories = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Categories fetched", data: await getCategoryTree() });
});

export { getCategories };
