import { currentUser } from "../middleware/authenticate.ts";
import {
  cancelOwnOrder,
  createOrder,
  findOrderById,
  findVisibleOrder,
  previewCheckout,
  userOrderHistory,
} from "../services/order.service.ts";
import createInvoicePdf from "../services/invoicePdf.ts";
import AppError from "../utils/AppError.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type { NewOrder, OrderHistoryQuery, OwnCancellation, PreviewRequest } from "../validation/order.schema.ts";

const checkoutPreview = asyncHandler(async (req: ApiRequest<unknown, PreviewRequest>, res) => {
  sendSuccess(res, { message: "Checkout preview", data: await previewCheckout(currentUser(req)._id, req.body) });
});

const creatingOrder = asyncHandler(async (req: ApiRequest<unknown, NewOrder>, res) => {
  const order = await createOrder(currentUser(req)._id, req.body);
  sendSuccess(res, { status: 201, message: "Order placed", data: order });
});

const findOrder = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Order fetched", data: await findOrderById(currentUser(req), req.params.id) });
});

const downloadInvoice = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  const order = await findVisibleOrder(currentUser(req), req.params.id);
  const { invoice } = order;
  if (!invoice) throw new AppError(409, "There is an invoice once the shop has confirmed the order");
  const file = await createInvoicePdf(order, invoice);
  res.attachment(`${invoice.number}.pdf`).set("Cache-Control", "private, no-store").send(file);
});

const orderHistory = asyncHandler(async (req: ApiRequest<unknown, unknown, OrderHistoryQuery>, res) => {
  const orders = await userOrderHistory(currentUser(req)._id, req.query);
  sendSuccess(res, { message: "Order history fetched", data: orders });
});

const cancelCustomerOrder = asyncHandler(async (req: ApiRequest<WithId, OwnCancellation>, res) => {
  const order = await cancelOwnOrder(currentUser(req)._id, req.params.id, req.body.reason);
  sendSuccess(res, { message: "Order cancelled", data: order });
});

export { checkoutPreview, creatingOrder, downloadInvoice, findOrder, orderHistory, cancelCustomerOrder };
