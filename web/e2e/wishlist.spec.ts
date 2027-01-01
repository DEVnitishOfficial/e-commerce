import { expect, test } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  fillSignUp,
  heading,
  newEmail,
} from "./helpers.ts";

const JEANS = "Light-wash slim jeans";

test("a product goes from a heart to the wishlist, to the bag and back", async ({ page }) => {
  const heart = page
    .getByRole("button", { name: `Save ${JEANS} to your wishlist` })
    .filter({ visible: true });
  const notice = page.getByRole("status").filter({ hasText: "your wishlist" });
  const panel = page.getByRole("dialog");
  const list = "/products?query=jeans";

  await test.step("a visitor presses the heart, signs up, and it is saved", async () => {
    await page.goto(list);
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await heart.click();
    await expect(page.getByText("Log in and we will save it to your wishlist.")).toBeVisible();
    await page.getByRole("link", { name: "Create an account" }).click();
    await fillSignUp(page, newEmail());
    await expect(page).toHaveURL(list);
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await expect(notice).toContainText("Saved to your wishlist");
  });

  await test.step("the heart is also on after a reload and on the product's page", async () => {
    await page.reload();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: JEANS }).click();
    await expect(heading(page, JEANS)).toBeVisible();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
  });

  await test.step("removing can be undone", async () => {
    await page.getByRole("banner").getByRole("link", { name: "Wishlist" }).click();
    await expect(heading(page, "My wishlist")).toBeVisible();
    await expectAccessible(page);
    await heart.click();
    await expect(notice).toContainText("Removed from your wishlist");
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await notice.getByRole("button", { name: "Undo" }).click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
  });

  await test.step("into the bag, after choosing a size", async () => {
    await page.getByRole("button", { name: /^Move to bag/ }).click();
    await panel.getByRole("button", { name: "Move to bag" }).click();
    await expect(panel.getByText("Choose a size first")).toBeVisible();
    await panel.getByRole("radio", { name: "28" }).click();
    await panel.getByRole("button", { name: "Move to bag" }).click();
    await expect(panel.getByText("Added to your bag")).toBeVisible();
    await page.keyboard.press("Escape");
    // Keyboard users continue where they were.
    await expect(page.getByRole("button", { name: /^Move to bag/ })).toBeFocused();
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    await expect(heading(page, "Your wishlist is empty")).toBeVisible();
  });

  await test.step("back to the wishlist, and undo", async () => {
    await page.goto("/cart");
    await page.getByRole("button", { name: `Move to wishlist ${JEANS}` }).click();
    await expect(page.getByText(`${JEANS} is on your wishlist now`)).toBeVisible();
    await expect(heading(page, "Your bag is empty")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(heading(page, "Shopping bag")).toBeVisible();
    await expect(page.getByText("is on your wishlist now")).toBeHidden();
    // Two quick clicks are one move, and it can still be undone.
    const sent: string[] = [];
    page.on("request", (request) => {
      if (/wishlist|cart_items/.test(request.url())) sent.push(request.method());
    });
    await page.getByRole("button", { name: `Move to wishlist ${JEANS}` }).dblclick();
    await expect(heading(page, "Your bag is empty")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
    expect(sent.filter((method) => method === "PUT" || method === "DELETE")).toEqual([
      "PUT",
      "DELETE",
    ]);
  });

  await test.step("says so when it cannot know what is saved, and can try again", async () => {
    await page.route("**/api/wishlist/ids", (route) => route.abort());
    await page.goto("/account/wishlist");
    await expect(page.getByText("We could not load your wishlist")).toBeVisible({
      timeout: 15_000,
    });
    await page.unroute("**/api/wishlist/ids");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
  });

  await test.step("on a small phone", async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/account/wishlist");
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
  });
});
