import { expect, test } from "@playwright/test";
import { fillSignUp, heading, newEmail, PASSWORD, logIn, saveAddress } from "./helpers.ts";

test("a new customer finds a product, orders it and cancels the order", async ({ page }) => {
  const email = newEmail();
  const bag = page.getByRole("banner").getByRole("link", { name: /^Bag/ });
  const panel = page.getByRole("dialog");

  await test.step("search, then filter", async () => {
    await page.goto("/");
    await page.getByRole("searchbox").fill("jeans");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/query=jeans/);
    await page.getByRole("checkbox", { name: /^Blue/ }).check();
    await expect(page).toHaveURL(/color=Blue/i);
    await page
      .getByRole("link", { name: /Light-wash slim jeans/ })
      .first()
      .click();
    await expect(heading(page, "Light-wash slim jeans")).toBeVisible();
  });

  await test.step("a visitor fills a bag without an account", async () => {
    const add = page.getByRole("button", { name: "Add to bag" });
    await add.click();
    await expect(page.getByText("Choose a size first")).toBeVisible();
    await page.getByRole("radio", { name: "28" }).click();
    await add.click();
    await expect(panel.getByText("Added to your bag")).toBeVisible();
    await panel.getByRole("link", { name: "View bag" }).click();
    await expect(heading(page, "Shopping bag")).toBeVisible();
    await expect(bag).toContainText("1 item");
  });

  let order = "";
  await test.step("checkout, after making an account", async () => {
    await page.getByRole("link", { name: "Go to checkout" }).click();
    await expect(page.getByText("Your bag comes with you")).toBeVisible();
    await page.getByRole("link", { name: "Create an account" }).click();
    await fillSignUp(page, email);
    await saveAddress(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(heading(page, "Thank you, Asha")).toBeVisible();
    order = await page.getByText(/^TA-\d+$/).innerText();
    await expect(bag).not.toContainText("item");
  });

  await test.step("cancel the order", async () => {
    await page.getByRole("link", { name: "Follow this order" }).click();
    await expect(heading(page, `Order ${order}`)).toBeVisible();
    await page.getByRole("button", { name: "Cancel order" }).click();
    const question = page.getByRole("alertdialog");
    await question.getByLabel(/Why do you/).selectOption("It takes too long");
    await question.getByRole("button", { name: "Cancel order" }).click();
    await expect(question).toBeHidden();
    await expect(page.getByRole("button", { name: "Cancel order" })).toBeHidden();
  });

  await test.step("after logging out, nobody else sees the orders", async () => {
    await page.getByRole("button", { name: "Account of Asha" }).click();
    await panel.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
    await page.goto("/account/orders");
    await expect(page).toHaveURL(/\/login\?next=\/account\/orders/);
    await logIn(page, email, PASSWORD);
    await expect(page.getByRole("link", { name: `Order ${order}` })).toBeVisible();
  });
});
