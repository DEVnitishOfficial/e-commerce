import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

// Every setting is read and checked here, so the rest of the code never touches process.env.
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), quiet: true });

const optionalText = z.string().trim().optional().transform((value) => value || undefined);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(0).max(65535).default(5000),
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  CLIENT_URLS: z
    .string()
    .default("http://localhost:3001")
    .transform((value) => value.split(",").map((url) => url.trim().replace(/\/$/, "")).filter(Boolean))
    .pipe(z.array(z.url()).min(1)),
  // How many proxies of the hosting company stand in front of this server. Without the right number, all
  // customers seem to have the same address and share one request limit.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  // A secret that our own website's server sends. One address asks for all visitors, so it gets a higher limit.
  WEBSITE_KEY: optionalText.pipe(z.string().min(32, "must be at least 32 characters").optional()),
  WEBSITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20000),
  // Optional: without them the server still runs, but online payment is unavailable.
  RAZORPAY_KEY_ID: optionalText,
  RAZORPAY_SECRET: optionalText,
  RAZORPAY_WEBHOOK_SECRET: optionalText,
  // Any email service. Without one, emails are saved as files on this computer.
  SMTP_HOST: optionalText,
  SMTP_PORT: z.preprocess((value) => value || undefined, z.coerce.number().int().min(1).max(65535).default(587)),
  SMTP_USER: optionalText,
  SMTP_PASSWORD: optionalText,
  // The address that customers see. The email service has to know that it is yours.
  EMAIL_FROM: optionalText.pipe(z.email().optional()),
  // Where emails are saved without an email service. The default is server/emails.
  EMAIL_FOLDER: optionalText,
  // Printed on every invoice.
  SHOP_NAME: optionalText.pipe(z.string().max(60).default("Taana")),
  SHOP_ADDRESS: optionalText.pipe(z.string().max(300).optional()),
  SHOP_EMAIL: optionalText.pipe(z.email().optional()),
}).refine(({ NODE_ENV, SHOP_ADDRESS }) => NODE_ENV !== "production" || SHOP_ADDRESS, {
  path: ["SHOP_ADDRESS"],
  message: "is needed on a live server, because every invoice must say who sold the items",
}).refine(({ NODE_ENV, SMTP_HOST }) => NODE_ENV !== "production" || SMTP_HOST, {
  path: ["SMTP_HOST"],
  message: "is needed on a live server, or nobody can get a new password",
}).refine(({ SMTP_HOST, EMAIL_FROM }) => !SMTP_HOST || EMAIL_FROM, {
  path: ["EMAIL_FROM"],
  message: "is needed together with SMTP_HOST",
});

const result = schema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid settings. Compare server/.env with server/.env.example:");
  for (const issue of result.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export default result.data;
