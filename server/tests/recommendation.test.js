import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

let api;
let stop;
let count = 0;
const categories = {};
const model = (name) => mongoose.model(name);
const newId = () => new mongoose.Types.ObjectId();

beforeAll(async () => {
  ({ api, stop } = await startApi());
  for (const path of ["men", "men/clothing", "men/clothing/shirts", "men/clothing/jeans", "men/shoes", "women"]) {
    categories[path] = await model("categories").create({ name: path, path, level: path.split("/").length });
  }
});
beforeEach(() => Promise.all(["orders", "products"].map((name) => model(name).deleteMany({}))));
afterAll(() => stop?.());

const product = async (title, path, price, { quantity = 5, ...change } = {}) => {
  const saved = await model("products").create({
    title, description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg", price,
    discountedPrice: price, discountPercent: 0, category: categories[path]._id, sizes: [{ name: "M", quantity }],
    quantity, ...change,
  });
  return String(saved._id);
};
const order = (user, products, change = {}) =>
  model("orders").collection.insertOne({
    orderNumber: `TA-${++count}`, user, status: "PLACED", createdAt: new Date(),
    items: products.map((id) => ({ product: new mongoose.Types.ObjectId(id), quantity: 1 })), ...change,
  });
const read = async (path) => {
  const response = await api("GET", `/api/products/${path}`);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data.map(({ title }) => title);
};

describe("products by id", () => {
  it("keeps the order of the ids, and leaves out what is no longer sold", async () => {
    const a = await product("A", "men/clothing/shirts", 500);
    const b = await product("B", "men/shoes", 500, { quantity: 0 });
    const hidden = await product("Hidden", "men/shoes", 500, { deletedAt: new Date() });
    assert.deepEqual(await read(`by-ids?ids=${b},${hidden},${newId()},${a.toUpperCase()},${b}`), ["B", "A"]);
  });

  it("refuses anything that is not a short list of ids", async () => {
    const many = Array.from({ length: 25 }, newId).join(",");
    for (const query of ["", "?ids=", "?ids=x", `?ids=${newId()},`, `?ids=${many}`, `?ids[$ne]=${newId()}`]) {
      for (const path of ["by-ids", "similar"]) {
        assert.equal((await api("GET", `/api/products/${path}${query}`)).status, 400, path + query);
      }
    }
  });
});

describe("similar products", () => {
  it("shows the same kind first, the closest price first, and then the wider category", async () => {
    const seed = await product("Seed", "men/clothing/shirts", 1000);
    await product("Far shirt", "men/clothing/shirts", 3000);
    await product("Near shirt", "men/clothing/shirts", 900);
    await product("Jeans", "men/clothing/jeans", 1000);
    await product("Shoes", "men/shoes", 1000);
    await product("Saree", "women", 1000);
    await product("Sold out", "men/clothing/shirts", 1000, { quantity: 0 });
    await product("Hidden", "men/clothing/shirts", 1000, { deletedAt: new Date() });
    assert.deepEqual(await read(`similar?ids=${seed}`), ["Near shirt", "Far shirt", "Jeans", "Shoes"]);
  });

  it("takes turns between the newest products, and shows none of the given ones", async () => {
    const shirt = await product("Shirt", "men/clothing/shirts", 1000);
    const saree = await product("Saree", "women", 1000, { deletedAt: new Date() });
    for (const price of [1001, 1002]) {
      await product(`Shirt ${price}`, "men/clothing/shirts", price);
      await product(`Saree ${price}`, "women", price);
    }
    assert.deepEqual(await read(`similar?ids=${saree},${shirt}`), ["Saree 1001", "Shirt 1001", "Saree 1002", "Shirt 1002"]);
    assert.deepEqual(await read(`similar?ids=${newId()}`), []);
  });

  it("gives back one row at most", async () => {
    const seed = await product("Seed", "men/shoes", 1000);
    await Promise.all(Array.from({ length: 15 }, (_, index) => product(`Shoe ${index}`, "men/shoes", 900 + index)));
    assert.equal((await read(`similar?ids=${seed}`)).length, 12);
  });
});

describe("often bought together", () => {
  it("counts customers, and never shows what only one of them ordered", async () => {
    const [jeans, belt, cap, private_, gone] = await Promise.all([
      product("Jeans", "men/clothing/jeans", 1000), product("Belt", "men", 200), product("Cap", "men", 200),
      product("Private", "men", 200), product("Gone", "men", 200, { quantity: 0 }),
    ]);
    const [asha, ravi, meera] = [newId(), newId(), newId()];
    await order(asha, [jeans, jeans, belt, cap, gone]);
    await order(ravi, [jeans, belt, cap, gone]);
    await order(meera, [jeans, belt]);
    // One customer who buys the same again is still one customer.
    await order(meera, [jeans, private_]);
    await order(meera, [jeans, private_]);
    // These were never really bought.
    await order(asha, [jeans, private_], { status: "CANCELLED" });
    await order(ravi, [jeans, private_], { status: "PENDING" });
    assert.deepEqual(await read(`id/${jeans}/also-bought`), ["Belt", "Cap"]);
    assert.deepEqual(await read(`id/${private_}/also-bought`), []);
    assert.equal((await api("GET", "/api/products/id/x/also-bought")).status, 400);
  });

  it("finds what is in stock behind many products that are sold out", async () => {
    const jeans = await product("Jeans", "men/clothing/jeans", 1000);
    const soldOut = await Promise.all(
      Array.from({ length: 60 }, (_, index) => product(`Gone ${index}`, "men", 200, { quantity: 0 }))
    );
    const belt = await product("Belt", "men", 200);
    const [asha, ravi, meera] = [newId(), newId(), newId()];
    await order(asha, [jeans, ...soldOut, belt]);
    await order(ravi, [jeans, ...soldOut, belt]);
    await order(meera, [jeans, ...soldOut]);
    assert.deepEqual(await read(`id/${jeans}/also-bought`), ["Belt"]);
  });
});
