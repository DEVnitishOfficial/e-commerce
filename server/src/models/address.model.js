import mongoose from "mongoose";

const text = { type: String, required: true, trim: true };

// Orders copy these fields too.
const addressFields = {
  firstName: text,
  lastName: text,
  streetAddress: text,
  city: text,
  state: text,
  zipCode: text,
  mobile: text,
};

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    ...addressFields,
  },
  { timestamps: true }
);

export { addressFields };
export default mongoose.model("addresses", addressSchema);
