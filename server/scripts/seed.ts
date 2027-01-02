// Fills the local database with sample products, one customer and one admin. Safe to run again.
// With --fresh it first deletes every product, category, order, return, review, wishlist and coupon, and empties the carts. Accounts are kept.
import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import env from "../src/config/env.ts";
import connectDb from "../src/config/db.ts";
import Cart from "../src/models/cart.model.ts";
import Category from "../src/models/category.model.ts";
import Coupon from "../src/models/coupon.model.ts";
import Order from "../src/models/order.model.ts";
import Return from "../src/models/return.model.ts";
import Product from "../src/models/product.model.ts";
import Review from "../src/models/review.model.ts";
import WishlistItem from "../src/models/wishlist.model.ts";
import User from "../src/models/user.model.ts";
import { emptyCart } from "../src/services/cart.service.ts";
import { createMultipleProduct } from "../src/services/product.service.ts";
import { createUser } from "../src/services/user.service.ts";

const PASSWORD = "password123";
const USERS = [
  { firstName: "demo", lastName: "user", email: "demo@example.com", role: "USER" },
  { firstName: "demo", lastName: "admin", email: "admin@example.com", role: "ADMIN" },
] as const;

const always = { startsOn: "2026-01-01", endsOn: null, isPublic: true, isActive: true };
const COUPONS = [
  { ...always, code: "WELCOME10", kind: "PERCENT", value: 10, maxDiscount: 500, maxUsesPerCustomer: 1, isFirstOrderOnly: true },
  { ...always, code: "FESTIVE500", kind: "AMOUNT", value: 500, minTotal: 4999, maxUsesPerCustomer: 2 },
  { ...always, code: "STYLE15", kind: "PERCENT", value: 15, maxDiscount: 2000, minTotal: 9999 },
  // Works, but is shown to nobody.
  { ...always, code: "THANKYOU250", kind: "AMOUNT", value: 250, minTotal: 1499, maxUses: 100, maxUsesPerCustomer: 1, isPublic: false },
] as const;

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
      // Nobody reads the mail of example.com.
      user.emailConfirmedAt = new Date();
      await user.save();
    }
    console.log(`${role}: ${details.email} / ${PASSWORD}`);
  }

  if (process.argv.includes("--fresh")) {
    for (const { collection } of [Review, Return, Order, WishlistItem, Coupon, Product, Category]) {
      const { deletedCount } = await collection.deleteMany({});
      console.log(`Deleted ${deletedCount} from ${collection.collectionName}`);
    }
    // An account without a cart cannot shop, so carts are emptied, not deleted.
    await Cart.updateMany({}, emptyCart);
  }

  if (await Coupon.exists({})) console.log("Coupons already exist, none added.");
  else console.log(`Added ${(await Coupon.create([...COUPONS])).length} coupons`);

  if (await Product.exists({})) {
    console.log("Products already exist, none added. To replace them, run: npm run seed -- --fresh");
  } else {
    const products = JSON.parse(await readFile(new URL("./data/products.json", import.meta.url), "utf8"));
    console.log(`Added ${(await createMultipleProduct(products)).length} products`);
  }
} finally {
  await mongoose.disconnect();
}
