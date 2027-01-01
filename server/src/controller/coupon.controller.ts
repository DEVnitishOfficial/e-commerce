import { currentUser } from "../middleware/authenticate.ts";
import { applyCoupon, findBagOffers, removeCoupon } from "../services/cart.service.ts";
import {
  createCoupon,
  deleteCoupon,
  getCoupon,
  listCoupons,
  listOffers,
  updateCoupon,
} from "../services/coupon.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";
import type { CouponRequest, CouponTerms, NewCoupon } from "../validation/coupon.schema.ts";

const getOffers = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Offers fetched", data: await listOffers() });
});

const getBagOffers = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Offers fetched", data: await findBagOffers(currentUser(req)._id) });
});

// Both give back the whole cart, like every other change to it.
const putCoupon = asyncHandler(async (req: ApiRequest<unknown, CouponRequest>, res) => {
  sendSuccess(res, { message: "Coupon applied", data: await applyCoupon(currentUser(req)._id, req.body.code) });
});

const takeOffCoupon = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Coupon removed", data: await removeCoupon(currentUser(req)._id) });
});

const getCoupons = asyncHandler(async (req: ApiRequest<unknown, unknown, PageRequest>, res) => {
  sendSuccess(res, { message: "Coupons fetched", data: await listCoupons(req.query) });
});

const getOneCoupon = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Coupon fetched", data: await getCoupon(req.params.id) });
});

const addCoupon = asyncHandler(async (req: ApiRequest<unknown, NewCoupon>, res) => {
  sendSuccess(res, { status: 201, message: "Coupon created", data: await createCoupon(req.body) });
});

const changeCoupon = asyncHandler(async (req: ApiRequest<WithId, CouponTerms>, res) => {
  sendSuccess(res, { message: "Coupon updated", data: await updateCoupon(req.params.id, req.body) });
});

const removeCouponForGood = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  await deleteCoupon(req.params.id);
  sendSuccess(res, { message: "Coupon deleted" });
});

export {
  getOffers,
  getBagOffers,
  putCoupon,
  takeOffCoupon,
  getCoupons,
  getOneCoupon,
  addCoupon,
  changeCoupon,
  removeCouponForGood,
};
