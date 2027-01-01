import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const newEmail = () => `asha-${Date.now()}@example.com`;
export const PASSWORD = "password123";

export const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { name, exact: true });

/** Next.js keeps the previous page hidden in the document, so look only at what the customer sees. */
const field = (page: Page, label: string | RegExp) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function fillSignUp(page: Page, email: string) {
  await field(page, "First name").fill("Asha");
  await field(page, "Last name").fill("Rao");
  await field(page, "Email").fill(email);
  await field(page, /^Mobile number/).fill("9876543210");
  await field(page, "Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}

export async function saveAddress(page: Page) {
  await field(page, "PIN code").fill("560001");
  await field(page, "House number, street and area").fill("Flat 4B, 12 MG Road");
  await field(page, "City or town").fill("Bengaluru");
  await field(page, "State").selectOption("Karnataka");
  const save = page.getByRole("button", { name: "Save address" });
  await save.click();
  await expect(save).toBeHidden();
}

/** Finds what people with a screen reader, a keyboard or weak eyes would stumble over. */
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

/** A page that is wider than the screen moves sideways under the finger. */
export async function expectNoSidewaysScroll(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}
