import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  fillSignUp,
  heading,
  newEmail,
  PASSWORD,
} from "./helpers.ts";
import { API_URL } from "./settings.ts";

const JEANS = "Light-wash slim jeans";
const SUNGLASSES = "Round gold-frame sunglasses";

const row = (page: Page, name: string) => page.getByRole("region", { name });
const recent = (page: Page) => row(page, "Recently viewed");
const titles = (page: Page, name: string) =>
  row(page, name).getByRole("heading", { level: 3 }).allTextContents();

async function view(page: Page, title: string) {
  await page.goto(`/products?query=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: title }).first().click();
  // The cards in the list have the same name, but one level lower.
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
}

test("a visitor finds products again, and can clear them", async ({ page }) => {
  await test.step("a new visitor sees no empty rows", async () => {
    await page.goto("/");
    await expect(heading(page, "Best offers")).toBeVisible();
    await expect(recent(page)).toBeHidden();
    await expect(row(page, "Recommended for you")).toBeHidden();
  });

  await test.step("a product page shows the others, not itself", async () => {
    await view(page, JEANS);
    await expect(heading(page, "You may also like")).toBeVisible();
    await expect(recent(page)).toBeHidden();
    await view(page, SUNGLASSES);
    await expect(recent(page).getByRole("link", { name: JEANS })).toBeVisible();
    expect(await titles(page, "Recently viewed")).toEqual([JEANS]);
    await expectAccessible(page);
  });

  await test.step("the home page shows them, the last one first, and recommends others", async () => {
    await page.goto("/");
    await expect(recent(page).getByRole("link", { name: JEANS })).toBeVisible();
    expect(await titles(page, "Recently viewed")).toEqual([SUNGLASSES, JEANS]);
    await expect(row(page, "Recommended for you").getByRole("link").first()).toBeVisible();
    const recommended = await titles(page, "Recommended for you");
    expect(recommended).not.toContain(JEANS);
    expect(recommended).not.toContain(SUNGLASSES);
    await expectAccessible(page);
  });

  await test.step("clearing can be undone", async () => {
    const clear = recent(page).getByRole("button", { name: "Clear recently viewed products" });
    await clear.click();
    await expect(recent(page)).toBeHidden();
    await expect(row(page, "Recommended for you")).toBeHidden();
    await expect(page.getByText("Your recently viewed products were cleared")).toBeFocused();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(recent(page).getByRole("link", { name: JEANS })).toBeVisible();
    expect(await titles(page, "Recently viewed")).toEqual([SUNGLASSES, JEANS]);
    await clear.click();
    await page.reload();
    await expect(heading(page, "Best offers")).toBeVisible();
    await expect(recent(page)).toBeHidden();
  });
});

test("the list stays after signing up, and nothing is left after logging out", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await view(page, JEANS);
  await page.goto("/signup");
  await fillSignUp(page, newEmail());
  await expect(page.getByRole("button", { name: "Account of Asha" })).toBeVisible();

  await page.goto("/cart");
  await expect(heading(page, "Your bag is empty")).toBeVisible();
  await expect(recent(page).getByRole("link", { name: JEANS })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Account of Asha" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(recent(page)).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("recently-viewed"))).toBeNull();
});

/** A new customer who orders these products. Without the pages, which other tests cover. */
async function orderAs(request: APIRequestContext, name: string, productIds: string[]) {
  const send = async (method: "post" | "put", path: string, data: object, token = "") => {
    const headers = { Authorization: `Bearer ${token}` };
    const response = await request[method](API_URL + path, { data, headers });
    expect(response.ok(), `${path} ${await response.text()}`).toBe(true);
    return (await response.json()).data;
  };
  const person = { firstName: name, lastName: "Rao" };
  const { jwt } = await send("post", "/auth/signup", {
    ...person,
    email: `${name}-${newEmail()}`.toLowerCase(),
    password: PASSWORD,
  });
  const address = await send(
    "post",
    "/api/addresses",
    {
      ...person,
      streetAddress: "12 MG Road",
      city: "Pune",
      state: "Maharashtra",
      zipCode: "411001",
      mobile: "9876543210",
    },
    jwt,
  );
  let bag;
  for (const productId of productIds) {
    bag = await send("put", "/api/cart/add", { productId, size: "ONE SIZE", quantity: 1 }, jwt);
  }
  await send(
    "post",
    "/api/orders",
    { addressId: address._id, paymentMethod: "COD", expectedTotal: bag.totalDiscountedPrice },
    jwt,
  );
}

test("shows what different customers ordered together", async ({ page, request }) => {
  const answer = await request.get(`${API_URL}/api/products?size=ONE SIZE&stock=in_stock`);
  // The website remembers the answer for a minute, so this must be a product that no other test opens.
  const [second, first] = (await answer.json()).data.content.slice(-2);
  for (const name of ["Ravi", "Meera"]) await orderAs(request, name, [first._id, second._id]);

  await page.goto(`/products/${first._id}`);
  const together = row(page, "Often bought with this");
  await expect(together.getByRole("link", { name: second.title })).toBeVisible();
  await expect(together.getByRole("link")).toHaveCount(1);
});
