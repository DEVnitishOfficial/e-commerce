import { watchErrors } from "@/lib/browser-errors";

// Runs once in every browser, before the page starts. While developing, the browser's console is enough.
if (process.env.NODE_ENV === "production") watchErrors();
