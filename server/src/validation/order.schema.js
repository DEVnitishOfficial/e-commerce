import { z } from "zod";
import { ORDER_STATUSES } from "../models/order.model.js";
import { PAYMENT_METHODS } from "../services/orderService.js";
import { objectId, paginationSchema } from "./common.js";

const previewSchema = z.object({ addressId: objectId.optional() });

const createOrderSchema = z.object({
  addressId: objectId,
  paymentMethod: z.enum(PAYMENT_METHODS),
  // The total the customer saw. It is only compared, never used as the price.
  expectedTotal: z.number().min(0),
});

const orderHistorySchema = paginationSchema.extend({ status: z.enum(ORDER_STATUSES).optional() });

export { previewSchema, createOrderSchema, orderHistorySchema };
