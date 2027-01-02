import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";
import { EMAIL_KINDS } from "../utils/emailKind.ts";

const id = mongoose.Schema.Types.ObjectId;

// Emails that have to be sent, and those of the last weeks. It is saved in the same transaction as the change it is
// about, so there is never an order without its email, or an email about an order that was not saved.
// The text is written when it is sent. So no secret link is ever stored here.
const emailSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: EMAIL_KINDS, required: true },
    user: { type: id, ref: "users" },
    // Only for links that anyone can ask for. Maybe nobody has an account with this address.
    to: String,
    order: { type: id, ref: "orders" },
    orderReturn: { type: id, ref: "returns" },
    // When the server tries to send it. Null when nothing is left to do.
    sendAt: Date,
    // Counted in the limit of an address that is not confirmed, see mayWriteTo. So trying again costs nothing.
    isCounted: Boolean,
    tries: { type: Number, default: 0 },
    sentAt: Date,
    // The server gave up.
    failedAt: Date,
    // MongoDB deletes the document itself once this time has passed.
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);

emailSchema.index({ sendAt: 1 }, { partialFilterExpression: { sendAt: { $type: "date" } } });

type Email = InferSchemaType<typeof emailSchema>;
type EmailDocument = HydratedDocument<Email>;

export type { Email, EmailDocument };
export default mongoose.model("emails", emailSchema);
