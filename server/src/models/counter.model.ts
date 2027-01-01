import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({ _id: String, value: { type: Number, default: 0 } });

const Counter = mongoose.model("counters", counterSchema);

// Counts up in one operation, so two requests never get the same number. It does not join a transaction:
// every order would then wait for the one before it. An order that fails leaves a gap, which harms nobody.
const nextNumber = async (name: string) => {
  const { value } = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return value;
};

export { nextNumber };
export default Counter;
