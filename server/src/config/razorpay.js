import Razorpay from "razorpay";
import env from "./env.js";
import AppError from "../utils/AppError.js";

let client;

// Created on first use, so the server can run without payment keys.
const getRazorpay = () => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_SECRET) {
    throw new AppError(503, "Online payment is not available");
  }
  client ??= new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_SECRET });
  return client;
};

export default getRazorpay;
