import { currentUser } from "../middleware/authenticate.ts";
import {
  approveReturn,
  cancelReturn,
  countReturns,
  createReturn,
  deliverReplacement,
  getReturnForShop,
  getReturnOptions,
  listOwnReturns,
  listReturnsForShop,
  previewReturn,
  receiveReturn,
  recordRefund,
  rejectReturn,
  shipReplacement,
} from "../services/return.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type { Shipment } from "../validation/order.schema.ts";
import type {
  NewReturn,
  Pickup,
  RefundByHand,
  ReturnPreviewRequest,
  ReturnReceipt,
  ReturnRejection,
  ShopReturnQuery,
} from "../validation/return.schema.ts";

// For customers. In the first four, "id" is the order.
const getOptions = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  const options = await getReturnOptions(currentUser(req)._id, req.params.id);
  sendSuccess(res, { message: "Return options fetched", data: options });
});

const getReturnPreview = asyncHandler(async (req: ApiRequest<WithId, ReturnPreviewRequest>, res) => {
  const preview = await previewReturn(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { message: "Return preview", data: preview });
});

const addReturn = asyncHandler(async (req: ApiRequest<WithId, NewReturn>, res) => {
  const created = await createReturn(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { status: 201, message: "Return requested", data: created });
});

const getOwnReturns = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  const returns = await listOwnReturns(currentUser(req)._id, req.params.id);
  sendSuccess(res, { message: "Returns fetched", data: returns });
});

const cancelOwnReturn = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Return cancelled", data: await cancelReturn(currentUser(req)._id, req.params.id) });
});

// For the shop.
const getReturns = asyncHandler(async (req: ApiRequest<unknown, unknown, ShopReturnQuery>, res) => {
  sendSuccess(res, { message: "Returns fetched", data: await listReturnsForShop(req.query) });
});

const getReturnCounts = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Return counts fetched", data: await countReturns() });
});

const getReturn = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Return fetched", data: await getReturnForShop(req.params.id) });
});

const approve = asyncHandler(async (req: ApiRequest<WithId, Pickup>, res) => {
  const found = await approveReturn(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { message: "Return approved", data: found });
});

const reject = asyncHandler(async (req: ApiRequest<WithId, ReturnRejection>, res) => {
  const found = await rejectReturn(currentUser(req)._id, req.params.id, req.body.reason);
  sendSuccess(res, { message: "Return rejected", data: found });
});

const receive = asyncHandler(async (req: ApiRequest<WithId, ReturnReceipt>, res) => {
  const found = await receiveReturn(currentUser(req)._id, req.params.id, req.body.restock);
  sendSuccess(res, { message: "Items received", data: found });
});

const recordRefundByHand = asyncHandler(async (req: ApiRequest<WithId, RefundByHand>, res) => {
  const found = await recordRefund(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { message: "Refund recorded", data: found });
});

const ship = asyncHandler(async (req: ApiRequest<WithId, Shipment>, res) => {
  const found = await shipReplacement(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { message: "Replacement shipped", data: found });
});

const deliver = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  const found = await deliverReplacement(currentUser(req)._id, req.params.id);
  sendSuccess(res, { message: "Replacement delivered", data: found });
});

export {
  getOptions,
  getReturnPreview,
  addReturn,
  getOwnReturns,
  cancelOwnReturn,
  getReturns,
  getReturnCounts,
  getReturn,
  approve,
  reject,
  receive,
  recordRefundByHand,
  ship,
  deliver,
};
