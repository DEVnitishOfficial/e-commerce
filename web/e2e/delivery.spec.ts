import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, fillSignUp, heading, logIn, newEmail, saveAddress } from "./helpers.ts";
import { ADMIN } from "./settings.ts";

/** Saves the invoice and looks at the file. */
async function expectInvoice(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download invoice" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^INV-\d{4}-\d{5}\.pdf$/);
  const file = await readFile(await download.path());
  expect(file.subarray(0, 5).toString()).toBe("%PDF-");
}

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
    const courier = admin.getByLabel("Courier", { exact: true });
    const choices = admin.getByRole("listbox", { name: "Usual couriers" }).getByRole("option");
    await courier.click();
    await expect(choices).toHaveCount(6);
    await expectAccessible(admin);
    await courier.press("Escape");
    await expect(choices).toHaveCount(0);
    await courier.fill("de");
    await expect(choices).toHaveText(["Delhivery"]);
    await courier.press("ArrowDown");
    await courier.press("Enter");
    await expect(courier).toHaveValue("Delhivery");
    await courier.click();
    await choices.filter({ hasText: "Blue Dart" }).click();
    await expect(courier).toHaveValue("Blue Dart");
    await expect(choices).toHaveCount(0);
    await expectInvoice(admin);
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
    await expectInvoice(page);
    await page.getByRole("link", { name: /^Rate and review/ }).click();
    await page.getByRole("button", { name: "Write a review" }).click();
    await page.getByRole("radio", { name: /^5 star/ }).click();
    await page.getByLabel(/Your review/).fill("Light on the nose and good glass.");
    await page.getByRole("button", { name: "Save review" }).click();
    await expect(page.getByText("Your review is saved")).toBeVisible();
    await expect(page.getByText("Asha R.")).toBeVisible();
  });
});
