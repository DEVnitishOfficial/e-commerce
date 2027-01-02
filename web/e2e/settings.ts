import { tmpdir } from "node:os";
import path from "node:path";

export const API_URL = "http://localhost:5055";
export const SITE_URL = "http://localhost:3055";
export const WEBSITE_KEY = "only-for-the-browser-tests-on-this-computer";

/** Where the API saves its emails instead of sending them. */
export const EMAIL_FOLDER = path.join(tmpdir(), "e-commerce-e2e-emails");

/** Made by the seed script of the API. */
export const ADMIN = { email: "admin@example.com", password: "password123" };
