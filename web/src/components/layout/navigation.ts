import { routes } from "@/lib/routes";

type NavLink = { label: string; href: string };
export type NavSection = NavLink & { links: NavLink[] };

const category = (label: string, path: string): NavLink => ({
  label,
  href: routes.products({ category: path }),
});

/** The header menu and footer. Paths match the categories in the API. */
export const sections: NavSection[] = [
  {
    ...category("Women", "women"),
    links: [
      category("Dresses", "women/clothing/dresses"),
      category("Tops", "women/clothing/tops"),
      category("Trousers", "women/clothing/trousers"),
      category("Jeans", "women/clothing/jeans"),
      category("Coats", "women/clothing/coats"),
      category("Sarees", "women/ethnic-wear/sarees"),
      category("Kurta sets", "women/ethnic-wear/kurta-sets"),
      category("Anarkalis", "women/ethnic-wear/anarkalis"),
    ],
  },
  {
    ...category("Men", "men"),
    links: [
      category("Shirts", "men/clothing/shirts"),
      category("T-shirts", "men/clothing/t-shirts"),
      category("Trousers", "men/clothing/trousers"),
      category("Jeans", "men/clothing/jeans"),
      category("Jackets", "men/clothing/jackets"),
      category("Suits", "men/clothing/suits"),
    ],
  },
  {
    ...category("Accessories", "accessories"),
    links: [
      category("Shoes", "accessories/footwear/shoes"),
      category("Boots", "accessories/footwear/boots"),
      category("Heels", "accessories/footwear/heels"),
      category("Handbags", "accessories/carry/handbags"),
      category("Backpacks", "accessories/carry/backpacks"),
      category("Watches", "accessories/extras/watches"),
      category("Sunglasses", "accessories/extras/sunglasses"),
    ],
  },
];

export const saleLink: NavLink = {
  label: "Sale",
  href: routes.products({ sort: "discount", minDiscount: 1 }),
};

/** Shortcuts beside the menus in the header. */
export const quickLinks: NavLink[] = [
  { label: "New arrivals", href: routes.products({ sort: "newest" }) },
  category("Ethnic wear", "women/ethnic-wear"),
  category("Footwear", "accessories/footwear"),
  { label: "Under ₹2,500", href: routes.products({ maxPrice: 2500 }) },
];
