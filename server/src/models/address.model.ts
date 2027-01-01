import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

const text = { type: String, required: true, trim: true } as const;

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

type Address = InferSchemaType<typeof addressSchema>;
/** The part that is printed on a parcel. */
type AddressDetails = Pick<Address, keyof typeof addressFields>;
type AddressDocument = HydratedDocument<Address>;

export type { Address, AddressDetails, AddressDocument };
export { addressFields };
export default mongoose.model("addresses", addressSchema);
