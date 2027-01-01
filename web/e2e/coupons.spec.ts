import { expect, test } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  fillSignUp,
  heading,
  logIn,
  newEmail,
  saveAddress,
} from "./helpers.ts";
import { ADMIN } from "./settings.ts";

const JEANS = "Light-wash slim jeans";

test("the shop adds a coupon, and a customer saves with it", async ({ page, browser }) => {
  const code = `SAVE${Date.now() % 1_000_000}`;
  const panel = page.getByRole("dialog");
  const coupon = page.getByRole("group", { name: "Coupon" }).filter({ visible: true });
  const choose = coupon.getByRole("button", { name: "Use a coupon" });
  /** The line in the totals. Next.js keeps the page before hidden in the document. */
  const line = (name: string) => page.getByText(`Coupon ${name}`).filter({ visible: true });
  const putInBag = async () => {
    await page.goto("/products?query=jeans");
    await page.getByRole("link", { name: JEANS }).first().click();
    await expect(heading(page, JEANS)).toBeVisible();
    await page.getByRole("radio", { name: "28" }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
  };

  await test.step("the admin adds it", async () => {
    const admin = await (await browser.newContext()).newPage();
    await admin.goto("/admin/coupons/new");
    await logIn(admin, ADMIN.email, ADMIN.password);
    await admin.getByLabel("Code", { exact: true }).fill(code);
    await admin.getByLabel("Discount", { exact: true }).selectOption("A fixed amount");
    await admin.getByLabel("Amount in rupees").fill("300");
    await admin.getByRole("button", { name: "Add coupon" }).click();
    await expect(admin.getByText("Enter more than the discount")).toBeVisible();
    await admin.getByLabel("Smallest order in rupees").fill("1,000");
    await expect(admin.getByText("On orders of ₹1,000 or more")).toBeVisible();
    await expectAccessible(admin);
    await admin.setViewportSize({ width: 320, height: 640 });
    await expectNoSidewaysScroll(admin);
    await admin.getByRole("button", { name: "Add coupon" }).click();
    await expect(admin.getByRole("link", { name: code })).toBeVisible();
    await expectNoSidewaysScroll(admin);

    // Two open pages: the older one cannot switch a paused coupon on again by accident.
    await admin.getByRole("link", { name: code }).click();
    const colleague = await admin.context().newPage();
    const mine = admin.getByRole("form", { name: "Edit the coupon" });
    await expect(heading(admin, code)).toBeVisible();
    await mine.getByLabel("Uses in total").fill("50");
    await colleague.goto(admin.url());
    await colleague.getByLabel("Customers can use it").uncheck();
    await colleague.getByRole("button", { name: "Save changes" }).click();
    await expect(colleague.getByText("Saved.")).toBeVisible();
    await mine.getByRole("button", { name: "Save changes" }).click();
    await expect(admin.getByText("Someone else changed this coupon")).toBeVisible();
    await expect(mine.getByLabel("Customers can use it")).not.toBeChecked();
    await expect(mine.getByLabel("Uses in total")).toHaveValue("50");
    await mine.getByLabel("Customers can use it").check();
    await mine.getByRole("button", { name: "Save changes" }).click();
    await expect(admin.getByText("Saved.")).toBeVisible();
    await admin.context().close();
  });

  await test.step("the product's page shows it at once", async () => {
    await putInBag();
    await expect(panel.getByText("Added to your bag")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText(code)).toBeVisible();
  });

  await test.step("a wrong code says so, and an offer needs one press", async () => {
    await page.goto("/cart");
    await page.getByRole("link", { name: "Use a coupon" }).click();
    await page.getByRole("link", { name: "Create an account" }).click();
    await fillSignUp(page, newEmail());
    await choose.click();
    await expectAccessible(page);
    await panel.getByLabel("Coupon code").fill("nonsense");
    await panel.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(panel.getByText("We do not know this code")).toBeVisible();
    await panel.getByRole("button", { name: `Apply ${code}` }).click();
    await expect(panel).toBeHidden();
    await expect(coupon).toContainText("You save ₹300");
    await expect(coupon).toBeFocused();
    await expect(line(code)).toBeVisible();
  });

  await test.step("it can be changed at checkout, and is in the order", async () => {
    await page.getByRole("link", { name: "Go to checkout" }).click();
    await saveAddress(page);
    await coupon.getByRole("button", { name: "Remove the coupon" }).click();
    await expect(line(code)).toBeHidden();
    await choose.click();
    await panel.getByLabel("Coupon code").fill("welcome10");
    await panel.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(line("WELCOME10")).toBeVisible();
    await page.setViewportSize({ width: 320, height: 640 });
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(heading(page, "Thank you, Asha")).toBeVisible();
    await page.getByRole("link", { name: "Follow this order" }).click();
    await expect(line("WELCOME10")).toBeVisible();
  });

  await test.step("a first-order coupon does not work a second time", async () => {
    await putInBag();
    await expect(panel.getByText("Added to your bag")).toBeVisible();
    await panel.getByRole("link", { name: "View bag" }).click();
    await choose.click();
    await expect(panel.getByRole("button", { name: `Apply ${code}` })).toBeVisible();
    await expect(panel.getByText("WELCOME10")).toBeHidden();
    await panel.getByLabel("Coupon code").fill("WELCOME10");
    await page.keyboard.press("Enter");
    await expect(panel.getByText("only for a first order")).toBeVisible();
  });
});
