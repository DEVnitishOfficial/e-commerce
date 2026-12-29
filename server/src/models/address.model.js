import mongoose from "mongoose";

const text = { type: String, required: true, trim: true };

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    firstName: text,
    lastName: text,
    streetAddress: text,
    city: text,
    state: text,
    zipCode: text,
    mobile: text,
  },
  { timestamps: true }
);

export default mongoose.model("addresses", addressSchema);
