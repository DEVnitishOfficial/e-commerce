import mongoose from "mongoose";
import AppError from "../utils/AppError.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";

const PING_TIMEOUT_MS = 2000;

// The hosting company asks this regularly, and restarts or replaces a server that does not answer well.
const checkHealth = asyncHandler(async (req, res) => {
  const { connection } = mongoose;
  const isConnected =
    connection.readyState === mongoose.ConnectionStates.connected &&
    (await connection.db?.command({ ping: 1 }, { timeoutMS: PING_TIMEOUT_MS }).then(
      () => true,
      () => false
    ));
  if (!isConnected) throw new AppError(503, "The database cannot be reached");
  sendSuccess(res, { message: "Healthy" });
});

export default checkHealth;
