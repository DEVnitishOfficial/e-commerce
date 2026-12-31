import { expect, test } from "@playwright/test";
import { fillSignUp, heading, logIn, newEmail, saveAddress } from "./helpers.ts";
import { ADMIN } from "./settings.ts";

test("the shop delivers an order and the customer reviews it", async ({ page, browser }) => {
  const product = "Round gold-frame sunglasses";

  await page.goto(`/products?query=${encodeURIComponent(product)}`);
  await page.getByRole("link", { name: product }).first().click();
  await expect(heading(page, product)).toBeVisible();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await fillSignUp(page, newEmail());
  await expect(page.getByRole("dialog").getByText("Added to your bag")).toBeVisible();
  await page.goto("/checkout");
  await saveAddress(page);
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(heading(page, "Thank you, Asha")).toBeVisible();
  const order = await page.getByText(/^TA-\d+$/).innerText();

  await test.step("a customer cannot open the shop admin", async () => {
    await page.goto("/admin");
    await expect(heading(page, "This page is for the shop's staff")).toBeVisible();
  });

  await test.step("the admin confirms, sends and delivers", async () => {
    const admin = await (await browser.newContext()).newPage();
    await admin.goto("/admin");
    await logIn(admin, ADMIN.email, ADMIN.password);
    await admin.getByRole("link", { name: `Order ${order}` }).click();
    await admin.getByRole("button", { name: "Confirm order" }).click();
    // The first press opens the form on this page, the second one sends it.
    await admin.getByLabel("Courier", { exact: true }).fill("Delhivery");
    await admin.getByLabel("Tracking number").fill("DL-12345");
    await admin.getByLabel("Expected delivery").fill("2099-01-05");
    await admin.getByRole("button", { name: "Mark as sent" }).click();
    await admin.getByRole("button", { name: "Mark as out for delivery" }).click();
    await admin.getByRole("button", { name: "Mark as delivered" }).click();
    const question = admin.getByRole("alertdialog");
    await question.getByRole("button", { name: "Mark as delivered" }).click();
    await expect(admin.getByText("was collected in cash")).toBeVisible();
    await admin.context().close();
  });

  await test.step("the customer writes a review", async () => {
    await page.goto("/account/orders");
    await page.getByRole("link", { name: `Order ${order}` }).click();
    await expect(page.getByText("Paid in cash on delivery")).toBeVisible();
    await page.getByRole("link", { name: /^Rate and review/ }).click();
    await page.getByRole("button", { name: "Write a review" }).click();
    await page.getByRole("radio", { name: /^5 star/ }).click();
    await page.getByLabel(/Your review/).fill("Light on the nose and good glass.");
    await page.getByRole("button", { name: "Save review" }).click();
    await expect(page.getByText("Your review is saved")).toBeVisible();
    await expect(page.getByText("Asha R.")).toBeVisible();
  });
});
