import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll } from "./helpers.ts";
import { API_URL, SITE_URL } from "./settings.ts";

const firstProduct = async () => {
  const { data } = await (await fetch(`${API_URL}/api/products?pageSize=1`)).json();
  return `/products/${data.content[0]._id}`;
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

    for (const path of ["/", "/products", await firstProduct(), "/cart", "/login", "/signup"]) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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
  expect(sitemap).toContain(`<loc>${SITE_URL}${await firstProduct()}</loc>`);
  expect(await (await request.get("/robots.txt")).text()).toContain(`${SITE_URL}/sitemap.xml`);

  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("an address that does not exist says so", async ({ page }) => {
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
