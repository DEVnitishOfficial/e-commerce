import mongoose from "mongoose";
import env from "./env.js";

const connectDb = async () => {
  const { connection } = await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`Connected to MongoDB at ${connection.host}/${connection.name}`);
};

export default connectDb;
