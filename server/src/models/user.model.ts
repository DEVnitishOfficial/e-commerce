import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, "user name is Required"],
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: [true, "User email is required"],
      unique: true,
      lowercase: true,
      match: [
        /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
        "please entre a valid email address(db)",
      ],
    },
    // When the customer opened the link that we sent to this address.
    emailConfirmedAt: {
      type: Date,
    },
    password: {
      type: String,
      required: [true, "password is required"],
      select: false,
    },
    passwordChangedAt: {
      type: Date,
    },
    role: {
      type: String,
      enum: ["USER", "ADMIN"], // enum → enumeration(means,consists of a set of distinct named values.)
      default: "USER",
    },
    mobileNo: {
      type: String,
    },
    defaultAddress: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "addresses",
    },
    paymentInformation: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "payment_information",
      },
    ],
  },
  {
    timestamps: true,
  }
);

type User = InferSchemaType<typeof userSchema>;
type UserDocument = HydratedDocument<User>;

export type { User, UserDocument };
export default mongoose.model("users", userSchema);
