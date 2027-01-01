import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import localFont from "next/font/local";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { AccountMenu } from "@/features/account/account-menu";
import { BagLink } from "@/features/bag/bag-link";
import { BagPanel } from "@/features/bag/bag-panel";
import { WishlistProvider } from "@/features/wishlist/wishlist-provider";
import { site } from "@/lib/site";
import { Providers } from "./providers";
import "./globals.css";

// "wdth" gives the wide cut used in headings.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
});

// Archivo keeps the ₹ sign in a second file of 85 KB. This is only that sign, cut out of it, in 2 KB.
const rupee = localFont({
  src: "./fonts/rupee.woff2",
  weight: "100 900",
  variable: "--font-rupee",
  adjustFontFallback: false,
  declarations: [
    { prop: "font-stretch", value: "62% 125%" },
    { prop: "unicode-range", value: "U+20B9" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | Clothing and accessories`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { siteName: site.name, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#1d1f63" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${rupee.variable}`}
      data-scroll-behavior="smooth"
    >
      <body className="flex min-h-svh flex-col">
        <a
          href="#main"
          className="sr-only z-50 bg-marigold px-5 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <Providers>
          <BagPanel>
            <WishlistProvider>
              <Header account={<AccountMenu />} bag={<BagLink />} />
              <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
                {children}
              </main>
              <Footer />
            </WishlistProvider>
          </BagPanel>
        </Providers>
      </body>
    </html>
  );
}
