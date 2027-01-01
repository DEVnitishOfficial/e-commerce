import { expect, test, type Page } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  fillSignUp,
  heading,
  logIn,
  newEmail,
} from "./helpers.ts";

const JEANS = "Light-wash slim jeans";
const SUNGLASSES = "Round gold-frame sunglasses";

const panel = (page: Page) => page.getByRole("dialog");
const bagLink = (page: Page) => page.getByRole("banner").getByRole("link", { name: /^Bag/ });
const quantityOf = (page: Page, title: string) =>
  page.getByLabel(`Quantity of ${title}`).filter({ visible: true });

async function add(page: Page, title: string, size?: string) {
  await page.goto(`/products?query=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: title }).first().click();
  await expect(heading(page, title)).toBeVisible();
  if (size) await page.getByRole("radio", { name: size }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(panel(page).getByText("Added to your bag")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
}

async function logOut(page: Page) {
  await page.getByRole("button", { name: "Account of Asha" }).click();
  await panel(page).getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
}

test("a visitor's bag stays, and joins their own bag after logging in", async ({ page }) => {
  const email = newEmail();

  await test.step("a customer has sunglasses in the bag and logs out", async () => {
    await page.goto("/signup");
    await fillSignUp(page, email);
    await expect(page.getByRole("button", { name: "Account of Asha" })).toBeVisible();
    await add(page, SUNGLASSES);
    await expect(bagLink(page)).toContainText("1 item");
    await logOut(page);
    await expect(bagLink(page)).not.toContainText("item");
  });

  await test.step("as a visitor, the bag works the same", async () => {
    await add(page, JEANS, "28");
    await add(page, SUNGLASSES);
    await page.goto("/cart");
    await expect(bagLink(page)).toContainText("2 items");
    await quantityOf(page, JEANS).selectOption("3");
    await expect(bagLink(page)).toContainText("4 items");
    await page.getByRole("button", { name: `Remove ${SUNGLASSES}` }).click();
    await expect(page.getByText(`${SUNGLASSES} was removed`)).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(quantityOf(page, SUNGLASSES)).toHaveValue("1");
    await expect(page.getByRole("button", { name: /^Move to wishlist/ })).toHaveCount(0);
    await page.reload();
    await expect(quantityOf(page, JEANS)).toHaveValue("3");
    await expectAccessible(page);
  });

  await test.step("another tab follows", async () => {
    const other = await page.context().newPage();
    await other.goto("/cart");
    await expect(quantityOf(other, JEANS)).toHaveValue("3");
    await quantityOf(page, JEANS).selectOption("2");
    await expect(quantityOf(other, JEANS)).toHaveValue("2");
    await other.close();
  });

  await test.step("on a small phone", async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  await test.step("without a connection, nothing is lost", async () => {
    await page.route("**/api/cart/join", (route) => route.abort());
    await page.getByRole("link", { name: "Log in", exact: true }).last().click();
    await expect(page.getByText("Your bag comes with you")).toBeVisible();
    await logIn(page, email);
    await expect(page.getByText("They are safe")).toBeVisible({ timeout: 15_000 });
    await expect(quantityOf(page, SUNGLASSES)).toHaveValue("1");
    await expect(quantityOf(page, JEANS)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Go to checkout" })).toBeDisabled();
    await expectAccessible(page);
    // The checkout says it too. Otherwise the order would be incomplete.
    await page.goto("/checkout");
    await expect(page.getByText("They are safe").filter({ visible: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("button", { name: "Place order" })).toHaveCount(0);
    await page.unroute("**/api/cart/join");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByLabel("PIN code").filter({ visible: true })).toBeVisible();
    await page.goto("/cart");
  });

  await test.step("both bags are one now, with nothing twice", async () => {
    await expect(quantityOf(page, JEANS)).toHaveValue("2");
    await expect(quantityOf(page, SUNGLASSES)).toHaveValue("1");
    await expect(page.getByText("They are safe")).toBeHidden();
    await page.reload();
    await expect(bagLink(page)).toContainText("3 items");
  });

  await test.step("after logging out, nothing of it stays in the browser", async () => {
    await logOut(page);
    await page.goto("/cart");
    await expect(heading(page, "Your bag is empty")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("visitor-bag"))).toBeNull();
  });
});
