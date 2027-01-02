import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, heading } from "./helpers.ts";
import { API_URL, SITE_URL } from "./settings.ts";

const firstProduct = async () => {
  const { data } = await (await fetch(`${API_URL}/api/products?pageSize=1`)).json();
  const { _id, title } = data.content[0];
  return { path: `/products/${_id}`, title };
};

for (const [device, viewport] of Object.entries({
  computer: { width: 1280, height: 800 },
  "small phone": { width: 320, height: 640 },
})) {
  test(`every public page works for everybody on a ${device}`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", ({ message }) => problems.push(message));
    page.on("console", (line) => {
      if (line.text().includes("Content Security Policy")) problems.push(line.text());
    });
    await page.setViewportSize(viewport);

    const product = await firstProduct();
    const pages = {
      "/": "Taana: clothing and accessories",
      "/products": "All products",
      [product.path]: product.title,
      "/cart": "Your bag is empty",
      "/login": "Log in",
      "/signup": "Create an account",
      "/forgot-password": "Forgot your password?",
      // Without the secret from the email.
      "/reset-password": "Choose a new password",
      "/confirm-email": "Your email address",
    };
    for (const [path, title] of Object.entries(pages)) {
      await test.step(path, async () => {
        expect((await page.goto(path))?.status()).toBe(200);
        await expect(heading(page, title)).toBeVisible();
        await expectAccessible(page);
        await expectNoSidewaysScroll(page);
      });
    }
    expect(problems).toEqual([]);
  });
}

test("search engines find the products, and other websites cannot frame the shop", async ({
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`<loc>${SITE_URL}${(await firstProduct()).path}</loc>`);
  expect(await (await request.get("/robots.txt")).text()).toContain(`${SITE_URL}/sitemap.xml`);

  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("an address that does not exist says so", async ({ page }) => {
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await expect(heading(page, "We could not find that page")).toBeVisible();
});
