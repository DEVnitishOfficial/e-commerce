import { currentUser } from "../middleware/authenticate.ts";
import { listSavedIds, listWishlist, removeProduct, saveProduct } from "../services/wishlist.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithProductId } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";

const getWishlist = asyncHandler(async (req: ApiRequest<unknown, unknown, PageRequest>, res) => {
  sendSuccess(res, { message: "Wishlist fetched", data: await listWishlist(currentUser(req)._id, req.query) });
});

const getSavedIds = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Saved products fetched", data: await listSavedIds(currentUser(req)._id) });
});

const addToWishlist = asyncHandler(async (req: ApiRequest<WithProductId>, res) => {
  const ids = await saveProduct(currentUser(req)._id, req.params.productId);
  sendSuccess(res, { message: "Saved to your wishlist", data: ids });
});

const removeFromWishlist = asyncHandler(async (req: ApiRequest<WithProductId>, res) => {
  const ids = await removeProduct(currentUser(req)._id, req.params.productId);
  sendSuccess(res, { message: "Removed from your wishlist", data: ids });
});

export { getWishlist, getSavedIds, addToWishlist, removeFromWishlist };
