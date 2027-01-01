import type { Request } from "express";
import type { ClientSession, Types } from "mongoose";

/** From the database it is an object, and from a web address it is text. Mongoose accepts both. */
type Id = Types.ObjectId | string;

/** Null outside a transaction. */
type DbSession = ClientSession | null;

/** The parts of a route's address, such as "/:id". */
type WithId = { id: string };
type WithOrderId = { orderId: string };
type WithProductId = { productId: string };

/** A request after its checks. The body is unknown until "validate" has checked it. */
type ApiRequest<Params = unknown, Body = unknown, Query = Request["query"]> = Request<Params, unknown, Body, Query>;

export type { ApiRequest, DbSession, Id, WithId, WithOrderId, WithProductId };
