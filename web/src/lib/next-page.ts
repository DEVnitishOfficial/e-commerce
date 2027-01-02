/**
 * Where to go after logging in. Anyone can put "?next=" in a link, so only pages of this shop count.
 * Without this check, a link to our real login page could lead on to a fake copy of the shop.
 */
export function safeNextPage(next: string | string[] | undefined): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  // Browsers read "//evil.com" and "/\evil.com" as another website, and ignore tabs and line breaks.
  const base = "http://shop.invalid";
  try {
    const url = new URL(next, base);
    if (url.origin !== base) return "/";
    const page = url.pathname + url.search;
    // "/.//evil.com" becomes "//evil.com" only after it has been read as an address.
    return page.startsWith("//") || /^\/(login|signup|forgot-password|reset-password)\b/.test(page)
      ? "/"
      : page + url.hash;
  } catch {
    return "/";
  }
}
