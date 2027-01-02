import mongoose from "mongoose";

const TOKEN_PURPOSES = ["RESET_PASSWORD", "CONFIRM_EMAIL"] as const;
type TokenPurpose = (typeof TOKEN_PURPOSES)[number];

// The secret part of a link in an email. Only the hash is stored, so a leaked database gives no usable links.
const userTokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
  purpose: { type: String, enum: TOKEN_PURPOSES, required: true },
  tokenHash: { type: String, required: true, unique: true },
  // MongoDB deletes the document itself once this time has passed.
  expiresAt: { type: Date, required: true, expires: 0 },
});

export type { TokenPurpose };
export default mongoose.model("usertokens", userTokenSchema);
