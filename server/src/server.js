import mongoose from "mongoose";
import env from "./config/env.js";
import connectDb from "./config/db.js";
import app from "./index.js";

const fail = (error) => {
  console.error("Could not start the server:", error.message);
  process.exit(1);
};

// Connect first, so the server never accepts requests it cannot answer.
await connectDb().catch(fail);

const server = app.listen(env.PORT, () => {
  console.log(`Server is listening on http://localhost:${server.address().port}`);
});
server.on("error", fail);

const shutdown = () => {
  // Let running requests finish, but do not wait forever.
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
