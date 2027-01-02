import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

// One document per logged-in device. Only hashes are stored, so a leaked database gives no usable tokens.
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    tokenHash: { type: String, required: true },
    previousTokenHash: { type: String },
    rotatedAt: { type: Date },
    // Of the password that was used to log in, see utils/passwordVersion.ts.
    passwordVersion: { type: Number, default: 0 },
    // MongoDB deletes the document itself once this time has passed.
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);

type Session = InferSchemaType<typeof sessionSchema>;
type SessionDocument = HydratedDocument<Session>;

export type { Session, SessionDocument };
export default mongoose.model("sessions", sessionSchema);
