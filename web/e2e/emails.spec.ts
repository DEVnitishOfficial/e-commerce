import { expect, test, type Page } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  fillSignUp,
  heading,
  logIn,
  newEmail,
} from "./helpers.ts";
import { EMAIL_FOLDER } from "./settings.ts";

/** The link in the newest email of this kind to this address. The server sends every few seconds. */
async function linkFrom(kind: string, to: string) {
  let link: string | undefined;
  await expect(async () => {
    const names = (await readdir(EMAIL_FOLDER)).filter((name) => name.endsWith(`${kind}.txt`));
    const texts = await Promise.all(
      names.sort().map((name) => readFile(path.join(EMAIL_FOLDER, name), "utf8")),
    );
    link = texts
      .findLast((text) => text.startsWith(`To: ${to}\n`))
      ?.match(/http\S+#token=\S+/)?.[0];
    expect(link).toBeTruthy();
  }).toPass({ timeout: 20_000 });
  return link ?? "";
}

const logOut = async (page: Page) => {
  await page.getByRole("button", { name: "Account of Asha" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
};

test("a customer confirms the email address and replaces a forgotten password", async ({
  page,
}) => {
  const email = newEmail();
  await page.setViewportSize({ width: 360, height: 740 });

  await test.step("confirms the address", async () => {
    await page.goto("/signup?next=/account");
    await fillSignUp(page, email);
    await expect(heading(page, "My profile")).toBeVisible();
    await expect(page.getByText("Not confirmed yet.")).toBeVisible();
    await expectAccessible(page);

    await page.goto(await linkFrom("confirm_email", email));
    await expect(page.getByText("Your email address is confirmed.")).toBeVisible();
    await expectAccessible(page);
    await page.goto("/account");
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    await logOut(page);
  });

  await test.step("asks for a link", async () => {
    // The way back to the login still knows where the customer was going.
    await page.goto("/login?next=/checkout");
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await expect(heading(page, "Forgot your password?")).toBeVisible();
    await expectAccessible(page);
    await expect(
      page.getByRole("main").getByRole("link", { name: "Log in" }).filter({ visible: true }),
    ).toHaveAttribute("href", "/login?next=/checkout");
    await page.getByLabel("Email").filter({ visible: true }).fill(email);
    await page.getByRole("button", { name: "Send me a link" }).click();
    await expect(heading(page, "Look in your mailbox")).toBeFocused();
    await expectNoSidewaysScroll(page);
  });

  await test.step("chooses a new password and logs in with it", async () => {
    const link = await linkFrom("password_reset", email);
    await page.goto(link);
    await expect(heading(page, "Choose a new password")).toBeVisible();
    await expectAccessible(page);
    await page.getByLabel("New password").filter({ visible: true }).fill("a-better-password");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Your new password is saved.")).toBeVisible();
    await logIn(page, email, "a-better-password");
    await expect(page.getByRole("button", { name: "Account of Asha" })).toBeVisible();

    // The same link a second time.
    await page.goto("/");
    await page.goto(link);
    await page.getByLabel("New password").filter({ visible: true }).fill("one-more-password");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("This link does not work any more.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Send me a new link" })).toBeVisible();
  });
});
