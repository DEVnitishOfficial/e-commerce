import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const isHttps = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false;
const api = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").origin;

/**
 * What the browser may load. If somebody gets code into a page, this makes it much harder to load more code or
 * to send data away. It is not a wall: an image address can still carry a little data to any server.
 * "unsafe-inline" is needed because Next.js writes small scripts into pages that are made in advance, and a
 * code for each visit would mean that no page can be made in advance.
 */
const contentSecurityPolicy = Object.entries({
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "https://checkout.razorpay.com",
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ],
  "style-src": ["'self'", "'unsafe-inline'"],
  // The shop can use photos from any address.
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "connect-src": [
    "'self'",
    api,
    "https://api.razorpay.com",
    "https://lumberjack.razorpay.com",
    ...(isDevelopment ? ["ws:"] : []),
  ],
  "frame-src": ["https://api.razorpay.com", "https://checkout.razorpay.com"],
  "form-action": ["'self'", "https://api.razorpay.com"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "frame-ancestors": ["'none'"],
})
  .map(([name, values]) => [name, ...values].join(" "))
  .join("; ");

const nextConfig: NextConfig = {
  // The browser tests build their own copy, so they never disturb this one.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  typescript: { tsconfigPath: process.env.NEXT_DIST_DIR ? "tsconfig.e2e.json" : "tsconfig.json" },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  images: {
    // Keep in step with OPTIMISED_IMAGE_HOSTS in src/components/ui/smart-image.tsx
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          ...(isHttps ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
