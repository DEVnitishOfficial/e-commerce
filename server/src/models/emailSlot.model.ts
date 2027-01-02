import mongoose from "mongoose";

// One document for each email that an address may get in an hour or a day, named "<kind>:<address>:<number>".
// The id is unique, so of two requests at the same moment only one can take it.
const emailSlotSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  // Free again after this time. MongoDB also deletes the document then.
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model("emailslots", emailSlotSchema);
