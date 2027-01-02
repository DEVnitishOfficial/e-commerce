import { saleLink } from "@/components/layout/navigation";
import { HomeOffers } from "@/features/coupons/home-offers";
import { CategoryTiles } from "@/features/home/category-tiles";
import { Collections } from "@/features/home/collections";
import { HeroCarousel } from "@/features/home/hero-carousel";
import { ProductRow } from "@/features/home/product-row";
import { Promises } from "@/features/home/promises";
import { RecentRow, RecommendedRow } from "@/features/recent/recent-rows";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";

const BUDGET = 2500;

export default function HomePage() {
  return (
    <div className="bg-mist pb-8">
      <h1 className="sr-only">{site.name}: clothing and accessories</h1>
      <CategoryTiles />
      <div className="page-gutter space-y-3 pt-3 lg:space-y-4 lg:pt-4">
        <HeroCarousel />
        <HomeOffers />
        <ProductRow
          title="Best offers"
          href={saleLink.href}
          filters={{ sort: "discount", minDiscount: 1 }}
        />
        <RecentRow />
        <Collections />
        <RecommendedRow />
        <ProductRow
          title="New arrivals"
          href={routes.products({ sort: "newest" })}
          filters={{ sort: "newest" }}
        />
        <ProductRow
          title="Under ₹2,500"
          href={routes.products({ maxPrice: BUDGET })}
          filters={{ sort: "price_low", maxPrice: BUDGET }}
        />
        <ProductRow
          title="Festive picks"
          href={routes.products({ category: "women/ethnic-wear" })}
          filters={{ category: "women/ethnic-wear" }}
        />
        <Promises />
      </div>
    </div>
  );
}
