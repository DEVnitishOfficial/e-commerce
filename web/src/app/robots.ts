import type { MetadataRoute } from "next";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: ["/admin", routes.account, routes.checkout, routes.cart] },
    sitemap: new URL("/sitemap.xml", site.url).href,
  };
}
