import mongoose from "mongoose";

// Remembers the requestKey of an order that was deleted, so a late retry cannot order it again.
const closedRequestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
  requestKey: { type: String, required: true },
});

closedRequestSchema.index({ user: 1, requestKey: 1 }, { unique: true });

export default mongoose.model("closedrequests", closedRequestSchema);
