import mongoose from "mongoose";
import type { DbSession } from "../utils/types.ts";

const counterSchema = new mongoose.Schema({ _id: String, value: { type: Number, default: 0 } });

const Counter = mongoose.model("counters", counterSchema);

// Counts up in one operation, so two requests never get the same number. Orders do not count in their transaction:
// each would then wait for the one before it. An order that fails leaves a gap, which harms nobody.
// Invoices must have no gaps, so they pass their session and do wait.
const nextNumber = async (name: string, session: DbSession = null) => {
  const { value } = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after", session }
  );
  return value;
};

export { nextNumber };
export default Counter;
