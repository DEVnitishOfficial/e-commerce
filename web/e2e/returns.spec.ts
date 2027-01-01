import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  heading,
  logIn,
  newEmail,
  PASSWORD,
} from "./helpers.ts";
import { ADMIN, API_URL } from "./settings.ts";

const PHONE = { width: 320, height: 720 };
const COMPUTER = { width: 1280, height: 720 };

/** Sends a request like the website does, and gives back the answer. */
const caller =
  (request: APIRequestContext, token = "") =>
  async (method: string, path: string, data?: object) => {
    const response = await request.fetch(API_URL + path, {
      method,
      data,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    const body = await response.json();
    expect(response.ok(), `${method} ${path}: ${JSON.stringify(body)}`).toBe(true);
    return body.data;
  };

/** A customer with two pieces of one product that were delivered. Ordering has its own test. */
async function deliverOrder(request: APIRequestContext) {
  const email = newEmail();
  const call = caller(request);
  const person = { firstName: "Asha", lastName: "Rao", email, password: PASSWORD };
  const customer = caller(request, (await call("POST", "/auth/signup", person)).jwt);
  const admin = caller(request, (await call("POST", "/auth/login", ADMIN)).jwt);

  const { content } = await call("GET", "/api/products?pageSize=50");
  type Listed = { _id: string; title: string; sizes: { name: string; quantity: number }[] };
  const product = (content as Listed[]).find(
    ({ sizes }) => sizes.filter(({ quantity }) => quantity > 4).length > 1,
  );
  const [size, otherSize] = product?.sizes.filter(({ quantity }) => quantity > 4) ?? [];
  if (!product || !size || !otherSize) throw new Error("The test needs a product with two sizes");

  const address = await customer("POST", "/api/addresses", {
    firstName: "Asha",
    lastName: "Rao",
    streetAddress: "Flat 4B, 12 MG Road",
    city: "Bengaluru",
    state: "Karnataka",
    zipCode: "560001",
    mobile: "9876543210",
  });
  const item = { productId: product._id, size: size.name, quantity: 2 };
  await customer("PUT", "/api/cart/add", item);
  const { totalDiscountedPrice } = await customer("GET", "/api/cart");
  const order = await customer("POST", "/api/orders", {
    addressId: address._id,
    paymentMethod: "COD",
    expectedTotal: totalDiscountedPrice,
  });
  const path = `/api/admin/orders/${order._id}`;
  await admin("PUT", `${path}/confirmed`);
  await admin("PUT", `${path}/ship`, {
    courier: "Delhivery",
    trackingNumber: "DL-12345",
    expectedDelivery: "2099-01-05",
  });
  await admin("PUT", `${path}/out-for-delivery`);
  await admin("PUT", `${path}/deliver`);
  return { email, order, product, otherSize: otherSize.name };
}

async function expectGoodOnEveryScreen(page: Page) {
  await expectAccessible(page);
  await page.setViewportSize(PHONE);
  await expectNoSidewaysScroll(page);
  await page.setViewportSize(COMPUTER);
}

test("a customer returns one piece for money and changes another for a new size", async ({
  page,
  browser,
  request,
}) => {
  const { email, order, otherSize } = await deliverOrder(request);
  const orderPath = `/account/orders/${order._id}`;
  const send = page.getByRole("button", { name: "Ask for the return" });

  await test.step("asks for another size", async () => {
    await page.goto(`/login?next=${orderPath}`);
    await logIn(page, email);
    await page.getByRole("link", { name: "Return or replace items" }).click();
    await expect(heading(page, "Return or replace items")).toBeVisible();
    await page.getByLabel("How many?").selectOption("1");
    await send.click();
    await expect(page.getByText("Choose what you would like")).toBeVisible();
    await page.getByLabel("What is the reason?").selectOption({ label: "The size does not fit" });
    await page.getByRole("radio", { name: /^A replacement/ }).check();
    await page.getByLabel("New size").selectOption(otherSize);
    await expectGoodOnEveryScreen(page);
    await send.click();
    await expect(heading(page, "Your return")).toBeVisible();
    await expect(page.getByText(`New: Size ${otherSize}`)).toBeVisible();
  });

  await test.step("asks for money back for the other piece", async () => {
    await page.getByRole("link", { name: "Return or replace items" }).click();
    await page.getByLabel("What is the reason?").selectOption("DAMAGED");
    await page.getByRole("radio", { name: /₹[\d,]+ back/ }).check();
    await send.click();
    await expect(page.getByText("Enter your UPI ID, such as name@okbank")).toBeVisible();
    await page.getByRole("textbox", { name: "Your UPI ID" }).fill("asha@okbank");
    await send.click();
    await expect(heading(page, "Your returns")).toBeVisible();
    await expect(page.getByRole("link", { name: "Return or replace items" })).toBeHidden();
    await expectGoodOnEveryScreen(page);
  });

  await test.step("the shop takes the item back and sends the money", async () => {
    const admin = await (await browser.newContext()).newPage();
    await admin.goto("/admin/returns?show=new");
    await logIn(admin, ADMIN.email, ADMIN.password);
    await expectGoodOnEveryScreen(admin);
    await admin
      .getByRole("listitem")
      .filter({ hasText: /₹[\d,]+ back/ })
      .getByRole("link", { name: /^Return RT-/ })
      .first()
      .click();
    await admin.getByLabel("Courier", { exact: true }).fill("Delhivery");
    await admin.getByLabel("Day of the pickup").fill("2099-01-05");
    await admin.getByRole("button", { name: "Approve and arrange pickup" }).click();
    await admin.getByRole("button", { name: "Items received" }).click();
    await expect(admin.getByText("Say first whether")).toBeVisible();
    await admin.getByRole("radio", { name: /^No, they are damaged/ }).check();
    await expectGoodOnEveryScreen(admin);
    await admin.getByRole("button", { name: "Items received" }).click();
    await expect(admin.getByText("asha@okbank")).toBeVisible();
    await admin.getByLabel("Reference number").fill("UTR123456");
    await admin.getByRole("button", { name: "Money was sent" }).click();
    await expect(admin.getByText(/The customer got ₹[\d,]+ back/)).toBeVisible();
    await admin.context().close();
  });

  await test.step("the customer sees it, and keeps the other piece after all", async () => {
    await page.reload();
    await expect(page.getByText(/^We sent ₹[\d,]+ back to asha@okbank/)).toBeVisible();
    await page.getByRole("button", { name: "Cancel return" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel return" }).click();
    await expect(page.getByText("You cancelled this return and keep the items.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Return or replace items" })).toBeVisible();
  });
});
