import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

let api;
let stop;
let admin;
let customer;
let ids;

const make = (title, change) => ({
  title, description: "A sample product", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
  price: 1000, discountedPrice: 500, sizes: [{ name: "M", quantity: 5 }], category: ["Men", "Clothing", "Kurtas"],
  ...change,
});
const CATALOGUE = [
  make("Cotton Kurta", { price: 1499, discountedPrice: 499, sizes: [{ name: "S", quantity: 0 }, { name: "m", quantity: 5 }] }),
  make("Silk Kurta", { color: "Light Green", brand: "Royal", discountedPrice: 900 }),
  make("Linen Shirt", { color: "Blue", discountedPrice: 900, category: ["Men", "Clothing", "Shirts"] }),
  make("Diver", { color: "Black", price: 5000, discountedPrice: 5000, sizes: [{ name: "One size", quantity: 2 }], category: ["Men", "Accessories", "Watches"] }),
  make("Bracelet", { color: "Gold", sizes: [{ name: "One size", quantity: 0 }], category: ["Women", "Accessories", "Watches"] }),
];

before(async () => {
  ({ api, stop } = await startApi());
  const signup = async (name) => {
    const body = { firstName: name, lastName: "T", email: `${name}@example.com`, password: "password123" };
    return (await api("POST", "/auth/signup", { body })).body.data.jwt;
  };
  [admin, customer] = [await signup("admin"), await signup("customer")];
  await mongoose.model("users").updateOne({ email: "admin@example.com" }, { role: "ADMIN" });
  const response = await api("POST", "/api/admin/products/creates", { token: admin, body: CATALOGUE });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  ids = Object.fromEntries(response.body.data.map(({ title, _id }) => [title, _id]));
});
after(() => stop?.());

const list = async (query, path = "/api/products") => {
  const response = await api("GET", `${path}?${query}`);
  assert.equal(response.status, 200, `${query} ${JSON.stringify(response.body)}`);
  return response.body.data;
};
const titles = async (...args) => (await list(...args)).content.map(({ title }) => title).sort();
const create = (change) => api("POST", "/api/admin/products", { token: admin, body: make("Temporary", change) });
const edit = (id, body) => api("PATCH", `/api/admin/products/${id}`, { token: admin, body });
const remove = (id) => api("DELETE", `/api/admin/products/${id}`, { token: admin });

describe("product list", () => {
  const cases = {
    "category=men": ["Cotton Kurta", "Diver", "Linen Shirt", "Silk Kurta"],
    "category=Men/Clothing": ["Cotton Kurta", "Linen Shirt", "Silk Kurta"],
    "category=men/accessories/watches": ["Diver"],
    "category=women/accessories/watches": ["Bracelet"],
    "category=nothing/here": [],
    "color=green": ["Cotton Kurta", "Silk Kurta"],
    "color=blue,black": ["Diver", "Linen Shirt"],
    "color=(": [],
    "size=m": ["Cotton Kurta", "Linen Shirt", "Silk Kurta"],
    "size=S": ["Cotton Kurta"],
    "size=S&stock=in_stock": [],
    "stock=out_of_stock": ["Bracelet"],
    "minPrice=900": ["Diver", "Linen Shirt", "Silk Kurta"],
    "maxPrice=499": ["Cotton Kurta"],
    "minPrice=500&maxPrice=900": ["Bracelet", "Linen Shirt", "Silk Kurta"],
    "minDiscount=50": ["Bracelet", "Cotton Kurta"],
    "category=men/clothing/kurtas&color=green&maxPrice=600": ["Cotton Kurta"],
    "color=&size=&minPrice=&stock=&sort=&category=": Object.values(CATALOGUE).map(({ title }) => title).sort(),
  };
  for (const [query, expected] of Object.entries(cases)) {
    it(query, async () => assert.deepEqual(await titles(query), expected));
  }

  it("sorts", async () => {
    const order = async (sort, field) => (await list(`sort=${sort}`)).content.map((product) => product[field]);
    assert.deepEqual(await order("price_low", "discountedPrice"), [499, 500, 900, 900, 5000]);
    assert.deepEqual(await order("price_high", "discountedPrice"), [5000, 900, 900, 500, 499]);
    assert.deepEqual(await order("discount", "discountPercent"), [66, 50, 10, 10, 0]);
  });

  it("shows every product exactly once across pages", async () => {
    const seen = [];
    for (const page of [1, 2, 3]) {
      const data = await list(`sort=price_low&pageSize=2&pageNumber=${page}`);
      assert.deepEqual([data.currentPage, data.totalPages, data.totalItems], [page, 3, 5]);
      seen.push(...data.content.map(({ _id }) => _id));
    }
    assert.equal(new Set(seen).size, 5);
    assert.deepEqual((await list("pageNumber=9")).content, []);
  });

  it("rejects invalid filters", async () => {
    const invalid = [
      "sort=random", "stock=null", "minPrice=abc", "minPrice=-1", "minPrice=9&maxPrice=1", "minDiscount=101",
      "pageSize=1000", "category=.*", "category[$ne]=x", "color[$ne]=x", "size=a&size=b", "color=,",
    ];
    for (const query of invalid) {
      assert.equal((await api("GET", `/api/products?${query}`)).status, 400, query);
    }
  });
});

describe("search", () => {
  const cases = {
    "query=kurtas": ["Cotton Kurta", "Silk Kurta"],
    "query=KURT": ["Cotton Kurta", "Silk Kurta"],
    "query=green silk": ["Silk Kurta"],
    "query=royal": ["Silk Kurta"],
    "query=men's watches": ["Diver"],
    "query=urta": [],
    "query=%25%25%25": [],
    "query=.*": [],
    "query=kurta&color=light green": ["Silk Kurta"],
  };
  for (const [query, expected] of Object.entries(cases)) {
    it(query, async () => assert.deepEqual(await titles(query, "/api/products/search"), expected));
  }

  it("needs a search text", async () => {
    for (const query of ["", "query=", "query=a", "query[$ne]=x"]) {
      assert.equal((await api("GET", `/api/products/search?${query}`)).status, 400, query);
    }
  });
});

describe("filter values", () => {
  const values = async (query) => {
    const response = await api("GET", `/api/products/filters?${query}`);
    assert.equal(response.status, 200, `${query} ${JSON.stringify(response.body)}`);
    return response.body.data;
  };
  const named = (list) => Object.fromEntries(list.map(({ name, path, count }) => [name ?? path, count]));

  it("lists what the shop has, with sizes in a natural order", async () => {
    const data = await values("");
    assert.deepEqual(named(data.categories), {
      "men/accessories/watches": 1, "men/clothing/kurtas": 2, "men/clothing/shirts": 1, "women/accessories/watches": 1,
    });
    assert.deepEqual(named(data.colors), { Black: 1, Blue: 1, Gold: 1, Green: 2 });
    assert.deepEqual(data.sizes.map(({ name }) => name), ["S", "M", "ONE SIZE"]);
    assert.deepEqual(data.price, { min: 499, max: 5000 });
    assert.equal(data.maxDiscount, 66);
  });

  it("promises exactly as many products as each filter then shows", async () => {
    for (const base of ["", "category=men", "stock=in_stock", "minPrice=600&size=M", "color=green&minDiscount=20"]) {
      const data = await values(base);
      const without = (key) => base.split("&").filter((part) => part && !part.startsWith(key)).join("&");
      for (const [key, choices] of [["category", data.categories], ["color", data.colors], ["size", data.sizes]]) {
        for (const { name, path, count } of choices) {
          const query = `${without(key)}&${key}=${name ?? path}`;
          assert.equal((await list(query)).totalItems, count, query);
        }
      }
    }
  });

  it("ignores a filter's own value but follows the others", async () => {
    const data = await values("color=blue&maxPrice=1000");
    assert.deepEqual(named(data.colors), { Blue: 1, Gold: 1, Green: 2 });
    assert.deepEqual(named(data.categories), { "men/clothing/shirts": 1 });
    assert.deepEqual(data.price, { min: 900, max: 900 });
  });

  it("follows the search text, and is empty when nothing matches", async () => {
    assert.deepEqual(named((await values("query=kurtas")).colors), { Green: 2 });
    const nothing = { categories: [], colors: [], sizes: [], price: null, maxDiscount: 0 };
    assert.deepEqual(await values("query=nothing"), nothing);
    assert.deepEqual(await values("query=.*"), nothing);
    assert.equal((await api("GET", "/api/products/filters?color[$ne]=x")).status, 400);
  });
});

describe("categories", () => {
  const paths = (tree) => tree.flatMap(({ path, children }) => [path, ...paths(children)]);

  it("returns the menu as a tree and hides empty categories", async () => {
    const extra = (await create({ category: ["Kids", "Toys", "Cars"] })).body.data;
    const menu = async () => paths((await api("GET", "/api/categories")).body.data);
    assert.ok((await menu()).includes("kids/toys/cars"));
    await remove(extra._id);
    assert.deepEqual(await menu(), [
      "men", "men/accessories", "men/accessories/watches",
      "men/clothing", "men/clothing/kurtas", "men/clothing/shirts",
      "women", "women/accessories", "women/accessories/watches",
    ]);
  });

  it("does not create duplicates when products are added at once", async () => {
    const category = ["Home", "Kitchen", "Mugs"];
    const results = await Promise.all([1, 2, 3, 4].map(() => create({ category })));
    assert.deepEqual(results.map(({ status }) => status), [201, 201, 201, 201]);
    assert.equal(new Set(results.map(({ body }) => body.data.category._id)).size, 1);
    await Promise.all(results.map(({ body }) => remove(body.data._id)));
  });
});

describe("product details", () => {
  it("shows one product with calculated discount and stock", async () => {
    const { status, body } = await api("GET", `/api/products/id/${ids["Cotton Kurta"]}`);
    assert.equal(status, 200);
    assert.equal(body.data.discountPercent, 66);
    assert.equal(body.data.quantity, 5);
    assert.deepEqual(body.data.sizes, [{ name: "S", quantity: 0 }, { name: "M", quantity: 5 }]);
    assert.equal(body.data.category.path, "men/clothing/kurtas");
  });

  it("answers 404 for missing and 400 for malformed ids", async () => {
    assert.equal((await api("GET", "/api/products/id/507f1f77bcf86cd799439011")).status, 404);
    assert.equal((await api("GET", "/api/products/id/bad")).status, 400);
  });
});

describe("admin changes", () => {
  it("rejects invalid products and names the field", async () => {
    const cases = [
      [{ price: 0, discountedPrice: undefined }, "price"], [{ price: 10.5 }, "price"], [{ price: "1000" }, "price"],
      [{ discountedPrice: 1001 }, "discountedPrice"],
      [{ sizes: [] }, "sizes"], [{ sizes: [{ name: "M", quantity: 1 }, { name: "m", quantity: 1 }] }, "sizes"],
      [{ sizes: [{ name: "M", quantity: -1 }] }, "sizes.0.quantity"],
      [{ imageUrl: "javascript:alert(1)" }, "imageUrl"], [{ imageUrl: "http://example.com/a.jpg" }, "imageUrl"],
      [{ images: ["javascript:alert(1)"] }, "images.0"],
      [{ images: Array(9).fill("https://example.com/a.jpg") }, "images"],
      [{ category: ["Men"] }, "category"], [{ category: ["Men", "!!!", "X"] }, "category.1"],
      [{ discountPercent: 99 }, "body"],
    ];
    for (const [change, field] of cases) {
      const response = await create(change);
      assert.equal(response.status, 400, JSON.stringify(change));
      assert.deepEqual(response.body.errors.map((error) => error.field), [field], JSON.stringify(change));
    }
  });

  it("saves a list completely or not at all", async () => {
    const body = [make("Bulk one"), make("Bulk two", { price: -1 })];
    assert.equal((await api("POST", "/api/admin/products/creates", { token: admin, body })).status, 400);
    assert.deepEqual(await titles("query=bulk", "/api/products/search"), []);
  });

  it("uses the full price when there is no discount", async () => {
    const { data } = (await create({ discountedPrice: undefined })).body;
    assert.deepEqual([data.discountedPrice, data.discountPercent], [1000, 0]);
    await remove(data._id);
  });

  it("keeps extra photos in order, and starts without any", async () => {
    const { _id, images } = (await create()).body.data;
    assert.deepEqual(images, []);
    const photos = ["https://example.com/b.jpg", "https://example.com/c.jpg"];
    assert.deepEqual((await edit(_id, { images: photos })).body.data.images, photos);
    assert.deepEqual((await edit(_id, { price: 1200 })).body.data.images, photos);
    assert.deepEqual((await edit(_id, { images: [] })).body.data.images, []);
    await remove(_id);
  });

  it("edits only what was sent and recalculates the rest", async () => {
    const { _id } = (await create()).body.data;
    const priced = (await edit(_id, { discountedPrice: 750 })).body.data;
    assert.deepEqual([priced.discountPercent, priced.quantity, priced.title], [25, 5, "Temporary"]);
    const stocked = (await edit(_id, { sizes: [{ name: "L", quantity: 7 }, { name: "XL", quantity: 1 }] })).body.data;
    assert.equal(stocked.quantity, 8);
    const moved = (await edit(_id, { category: ["Women", "Clothing", "Tops"] })).body.data;
    assert.equal(moved.category.path, "women/clothing/tops");

    assert.equal((await edit(_id, { price: 700 })).status, 400, "price below the discounted price");
    for (const body of [{}, { quantity: 99 }, { deletedAt: null }]) {
      assert.equal((await edit(_id, body)).status, 400, JSON.stringify(body));
    }
    await remove(_id);
  });

  it("hides a deleted product everywhere but keeps its record", async () => {
    const { _id } = (await create()).body.data;
    const addToCart = () =>
      api("PUT", "/api/cart/add", { token: customer, body: { productId: _id, size: "M" } });
    assert.equal((await addToCart()).status, 200);
    const item = (await api("GET", "/api/cart", { token: customer })).body.data.items[0]._id;

    assert.equal((await remove(_id)).status, 200);
    assert.equal((await api("GET", `/api/products/id/${_id}`)).status, 404);
    assert.ok(!(await titles("")).includes("Temporary"));
    assert.equal((await addToCart()).status, 409);
    const update = await api("PATCH", `/api/cart_items/${item}`, { token: customer, body: { quantity: 2 } });
    assert.equal(update.status, 409);
    assert.equal((await remove(_id)).status, 404);
    assert.ok(await mongoose.model("products").exists({ _id }));
  });

  it("lets the shop change a hidden product and put it back on sale", async () => {
    const { _id } = (await create()).body.data;
    await remove(_id);
    const edited = await edit(_id, { price: 2000 });
    assert.equal(edited.status, 200);
    assert.ok(edited.body.data.hiddenAt);
    assert.equal((await api("GET", `/api/products/id/${_id}`)).status, 404, "still hidden after the change");

    const restore = (id) => api("PUT", `/api/admin/products/${id}/restore`, { token: admin });
    for (const attempt of [1, 2]) {
      const { status, body } = await restore(_id);
      assert.deepEqual([status, body.data.hiddenAt, body.data.category.name], [200, null, "Kurtas"], `attempt ${attempt}`);
    }
    const { body } = await api("GET", `/api/products/id/${_id}`);
    assert.equal(body.data.price, 2000);
    assert.ok(!("hiddenAt" in body.data), "customers do not see the shop's fields");
    assert.equal((await restore("507f1f77bcf86cd799439011")).status, 404);
    await remove(_id);
  });

  it("refuses new stock when something was sold in the meantime", async () => {
    const { _id, sizes } = (await create()).body.data;
    const products = mongoose.model("products");
    const sell = () =>
      products.updateOne({ _id, "sizes.name": "M" }, { $inc: { "sizes.$.quantity": -1, quantity: -1 } });
    await sell();

    const refused = await edit(_id, { sizes: [{ name: "M", quantity: 20 }], expectedSizes: sizes, price: 3000 });
    assert.equal(refused.status, 409);
    const { price, quantity } = await products.findById(_id);
    assert.deepEqual([price, quantity], [1000, 4], "nothing was saved");

    const seen = [{ name: "M", quantity: 4 }];
    await products.updateOne({ _id }, { $push: { sizes: { name: "L", quantity: 3 } } });
    const twice = await edit(_id, { sizes: [{ name: "M", quantity: 20 }], expectedSizes: [...seen, ...seen] });
    assert.equal(twice.status, 409, "every size must have been seen");
    await products.updateOne({ _id }, { $pull: { sizes: { name: "L" } } });
    assert.equal((await edit(_id, { title: "Other title", expectedSizes: sizes })).status, 200, "stock was not touched");
    assert.equal((await edit(_id, { sizes: [{ name: "M", quantity: 20 }], expectedSizes: seen })).body.data.quantity, 20);
    assert.equal((await edit(_id, { expectedSizes: seen })).status, 400, "nothing to change");
    await remove(_id);
  });

  it("never loses a sale that happens at the same moment", async () => {
    const products = mongoose.model("products");
    for (let round = 0; round < 10; round += 1) {
      const { _id, sizes } = (await create()).body.data;
      const [saved] = await Promise.all([
        edit(_id, { sizes: [{ name: "M", quantity: 50 }], expectedSizes: sizes }),
        products.updateOne({ _id, "sizes.name": "M" }, { $inc: { "sizes.$.quantity": -1, quantity: -1 } }),
      ]);
      const { quantity, sizes: [size] } = await products.findById(_id);
      assert.ok([200, 409].includes(saved.status), String(saved.status));
      assert.deepEqual([quantity, size.quantity], saved.status === 200 ? [49, 49] : [4, 4]);
      await remove(_id);
    }
  });
});

describe("the shop's product list", () => {
  const shop = (path = "") => api("GET", `/api/admin/products${path}`, { token: admin });

  it("groups products by what the shop has to do, with matching numbers", async () => {
    const hidden = (await create({ title: "Hidden thing" })).body.data;
    await remove(hidden._id);
    const plenty = (await create({ title: "Plenty", sizes: [{ name: "M", quantity: 7 }] })).body.data;

    const counts = (await shop("/counts")).body.data;
    const titlesIn = async (group) =>
      (await shop(`?pageSize=100&group=${group}`)).body.data.content.map(({ title }) => title).sort();
    assert.deepEqual(await titlesIn("SOLD_OUT"), ["Bracelet"]);
    assert.deepEqual(await titlesIn("LOW_STOCK"), ["Cotton Kurta", "Diver"]);
    assert.ok((await titlesIn("ON_SALE")).includes("Plenty"));
    assert.ok((await titlesIn("HIDDEN")).includes("Hidden thing"));
    for (const [group, count] of Object.entries(counts)) {
      assert.equal((await titlesIn(group)).length, count, group);
    }
    const all = (await shop("?pageSize=1")).body.data;
    assert.equal(all.totalItems, counts.ON_SALE + counts.HIDDEN);
    await remove(plenty._id);
  });

  it("searches hidden products too, and opens one", async () => {
    const found = (await shop("?query=hidden thing")).body.data.content;
    assert.equal(found.length, 1);
    assert.ok(found[0].hiddenAt);
    assert.equal((await shop(`/${found[0]._id}`)).body.data.title, "Hidden thing");
    assert.deepEqual((await shop("?query=.*")).body.data.content, []);
    assert.equal((await shop("/507f1f77bcf86cd799439011")).status, 404);
    assert.equal((await shop("/bad")).status, 400);
    assert.equal((await shop("?group=OTHER")).status, 400);
  });

  it("is only for admins", async () => {
    for (const [method, path] of [["GET", ""], ["GET", "/counts"], ["GET", `/${ids.Diver}`], ["PUT", `/${ids.Diver}/restore`]]) {
      assert.equal((await api(method, `/api/admin/products${path}`, { token: customer })).status, 403, method + path);
      assert.equal((await api(method, `/api/admin/products${path}`)).status, 401, method + path);
    }
  });
});
