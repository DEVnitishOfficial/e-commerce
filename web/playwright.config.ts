import { defineConfig, devices } from "@playwright/test";
import { API_URL, EMAIL_FOLDER, SITE_URL, WEBSITE_KEY } from "./e2e/settings.ts";

const BUILD_FOLDER = ".next-e2e";
// Answers of the API from the last run would show products that no longer exist.
const forgetLastRun = `node -e "fs.rmSync('${BUILD_FOLDER}/cache/fetch-cache', { recursive: true, force: true })"`;

// The tests start their own API and website, on other ports and with their own database and build folder.
// Whatever you are running yourself is not touched. Only MongoDB must run: docker compose up -d --wait
export default defineConfig({
  testDir: "e2e",
  // They share one shop, and one browser at a time also works on a small computer.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: SITE_URL,
    channel: "chrome",
    // A missing button fails after this time, not after the whole minute of the test.
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  // Playwright waits for the API before it builds the website, which needs the products.
  webServer: [
    {
      command: "npm run seed -- --fresh && npm start",
      cwd: "../server",
      url: `${API_URL}/health`,
      timeout: 60_000,
      env: {
        NODE_ENV: "development",
        PORT: new URL(API_URL).port,
        MONGO_URI: "mongodb://127.0.0.1:27017/e-commerce-e2e?replicaSet=rs0",
        JWT_SECRET: "only-for-the-browser-tests-on-this-computer",
        CLIENT_URLS: SITE_URL,
        WEBSITE_KEY,
        AUTH_RATE_LIMIT_MAX: "500",
        // No test ever sends a real email.
        SMTP_HOST: "",
        EMAIL_FOLDER,
        // Without keys the shop offers cash on delivery only, so no test ever calls Razorpay.
        RAZORPAY_KEY_ID: "",
        RAZORPAY_SECRET: "",
        RAZORPAY_WEBHOOK_SECRET: "",
      },
    },
    {
      command: `${forgetLastRun} && npm run build && npx next start -p ${new URL(SITE_URL).port}`,
      url: SITE_URL,
      timeout: 300_000,
      env: {
        NEXT_DIST_DIR: BUILD_FOLDER,
        NEXT_PUBLIC_API_URL: API_URL,
        NEXT_PUBLIC_SITE_URL: SITE_URL,
        WEBSITE_KEY,
      },
    },
  ],
});
