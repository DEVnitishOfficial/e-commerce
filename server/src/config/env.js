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
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  // Optional: without them the server still runs, but online payment is unavailable.
  RAZORPAY_KEY_ID: optionalText,
  RAZORPAY_SECRET: optionalText,
  RAZORPAY_WEBHOOK_SECRET: optionalText,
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
