// Fills the local database with sample products, one customer and one admin. Safe to run again.
// With --fresh it first deletes every product, category, order and review, and empties the carts. Accounts are kept.
import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import env from "../src/config/env.js";
import connectDb from "../src/config/db.js";
import Cart from "../src/models/cart.model.js";
import Category from "../src/models/category.model.js";
import Order from "../src/models/order.model.js";
import Product from "../src/models/product.model.js";
import Review from "../src/models/review.model.js";
import User from "../src/models/user.model.js";
import { createMultipleProduct } from "../src/services/product.service.js";
import { createUser } from "../src/services/user.service.js";

const PASSWORD = "password123";
const USERS = [
  { firstName: "demo", lastName: "user", email: "demo@example.com", role: "USER" },
  { firstName: "demo", lastName: "admin", email: "admin@example.com", role: "ADMIN" },
];

// These passwords are public, so never create the accounts on a shared database.
const { hostname } = new URL(env.MONGO_URI);
if (env.NODE_ENV === "production" || !["localhost", "127.0.0.1"].includes(hostname)) {
  console.error("Seeding is only allowed on a local database.");
  process.exit(1);
}

await connectDb();
try {
  for (const { role, ...details } of USERS) {
    let user = await User.findOne({ email: details.email });
    if (!user) {
      user = await createUser({ ...details, password: PASSWORD });
      user.role = role;
      await user.save();
    }
    console.log(`${role}: ${details.email} / ${PASSWORD}`);
  }

  if (process.argv.includes("--fresh")) {
    for (const model of [Review, Order, Product, Category]) {
      const { deletedCount } = await model.deleteMany({});
      console.log(`Deleted ${deletedCount} from ${model.collection.name}`);
    }
    // An account without a cart cannot shop, so carts are emptied, not deleted.
    await Cart.updateMany({}, { items: [] });
  }

  if (await Product.exists({})) {
    console.log("Products already exist, none added. To replace them, run: npm run seed -- --fresh");
  } else {
    const products = JSON.parse(await readFile(new URL("./data/products.json", import.meta.url), "utf8"));
    console.log(`Added ${(await createMultipleProduct(products)).length} products`);
  }
} finally {
  await mongoose.disconnect();
}
