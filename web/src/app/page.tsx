import { saleLink } from "@/components/layout/navigation";
import { Festive } from "@/features/home/festive";
import { Hero } from "@/features/home/hero";
import { ProductSection } from "@/features/home/product-section";
import { routes } from "@/lib/routes";

export default function HomePage() {
  return (
    <>
      <Hero />
      <ProductSection
        title="New arrivals"
        link={{ label: "See everything new", href: routes.products({ sort: "newest" }) }}
        filters={{ sort: "newest", stock: "in_stock" }}
        count={8}
      />
      <Festive />
      <ProductSection
        title="On sale now"
        link={{ label: "See the whole sale", href: saleLink.href }}
        filters={{ sort: "discount", minDiscount: 1, stock: "in_stock" }}
        count={4}
      />
    </>
  );
}
