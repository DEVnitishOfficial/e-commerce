import type { ClientSession, Types } from "mongoose";

/** From the database it is an object, and from a web address it is text. Mongoose accepts both. */
type Id = Types.ObjectId | string;

/** Null outside a transaction. */
type DbSession = ClientSession | null;

export type { DbSession, Id };
