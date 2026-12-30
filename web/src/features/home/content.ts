import { routes } from "@/lib/routes";

/** What the home page shows, apart from live products. All photos are free to use under the Unsplash licence. */
const photo = (id: string, width: number, height: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&h=${height}&q=80`;
const square = (id: string, crop = "") => photo(id, 480, 480) + crop;
const shop = (category: string) => routes.products({ category });

export const categoryTiles = [
  {
    label: "Dresses",
    href: shop("women/clothing/dresses"),
    image: square("1572804013309-59a88b7e92f1", "&crop=top"),
  },
  {
    label: "Shirts",
    href: shop("men/clothing/shirts"),
    image: square("1596755094514-f87e34085b2c"),
  },
  {
    label: "Sarees",
    href: shop("women/ethnic-wear/sarees"),
    image: square("1610030469983-98e550d6193c", "&crop=top"),
  },
  {
    label: "Jackets",
    href: shop("men/clothing/jackets"),
    image: square("1591047139829-d91aecb6caea"),
  },
  {
    label: "Jeans",
    href: shop("women/clothing/jeans"),
    image: square("1604176354204-9268737828e4"),
  },
  {
    label: "Shoes",
    href: shop("accessories/footwear/shoes"),
    image: square("1560343090-f0409e92791a"),
  },
  {
    label: "Handbags",
    href: shop("accessories/carry/handbags"),
    image: square("1566150905458-1bf1fc113f0d"),
  },
  { label: "Suits", href: shop("men/clothing/suits"), image: square("1594938298603-c8148c4dae35") },
  {
    label: "Watches",
    href: shop("accessories/extras/watches"),
    image: square("1524592094714-0f0654e20314"),
  },
  {
    label: "Sunglasses",
    href: shop("accessories/extras/sunglasses"),
    image: square("1511499767150-a48a237f0083"),
  },
];

export const slides = [
  {
    title: "Good cloth, cut well",
    text: "Coats for cold mornings, cotton for warm ones, and silk for the evenings that matter.",
    action: { label: "Shop new arrivals", href: routes.products({ sort: "newest" }) },
    look: "indigo",
    images: [
      { src: photo("1539109136881-3be0616acf4b", 1100, 1000), position: "50% 40%" },
      { src: photo("1488161628813-04466f872be2", 1100, 1000), position: "50% 75%" },
    ],
  },
  {
    title: "Up to 30% off, right now",
    text: "Dresses, jackets, boots and bags. The price you see is the price you pay.",
    action: {
      label: "Shop the sale",
      href: routes.products({ sort: "discount", minDiscount: 1 }),
    },
    look: "marigold",
    images: [
      { src: photo("1515886657613-9f3515b0c78f", 1100, 1000) + "&crop=top", position: "50% 0%" },
      { src: photo("1591047139829-d91aecb6caea", 1100, 1000), position: "50% 40%" },
    ],
  },
  {
    title: "Silk for wedding season",
    text: "Sarees and anarkalis with woven borders and hand-tied dots.",
    action: { label: "Shop ethnic wear", href: shop("women/ethnic-wear") },
    look: "madder",
    images: [
      { src: photo("1617627143750-d86bc21e42bb", 1100, 1000), position: "50% 25%" },
      { src: photo("1583391733956-3750e0ff4e8b", 1100, 1000), position: "50% 45%" },
    ],
  },
] as const;

export const collections = [
  {
    title: "Fresh for her",
    href: shop("women"),
    items: [
      {
        label: "Coats",
        href: shop("women/clothing/coats"),
        image: square("1539533018447-63fcce2678e3"),
      },
      {
        label: "Tops",
        href: shop("women/clothing/tops"),
        image: square("1603344797033-f0f4f587ab60"),
      },
      {
        label: "Trousers",
        href: shop("women/clothing/trousers"),
        image: square("1594633312681-425c7b97ccd1"),
      },
      {
        label: "Kurta sets",
        href: shop("women/ethnic-wear/kurta-sets"),
        image: square("1597983073493-88cd35cf93b0"),
      },
    ],
  },
  {
    title: "Sorted for him",
    href: shop("men"),
    items: [
      {
        label: "Leather",
        href: shop("men/clothing/jackets"),
        image: square("1487222477894-8943e31ef7b2", "&crop=top"),
      },
      {
        label: "T-shirts",
        href: shop("men/clothing/t-shirts"),
        image: square("1521572163474-6864f9cf17ab"),
      },
      {
        label: "Sweatshirts",
        href: shop("men/clothing/sweatshirts"),
        image: square("1556821840-3a63f95609a7"),
      },
      {
        label: "Jeans",
        href: shop("men/clothing/jeans"),
        image: square("1638247025967-b4e38f787b76"),
      },
    ],
  },
  {
    title: "On your feet",
    href: shop("accessories/footwear"),
    items: [
      {
        label: "Boots",
        href: shop("accessories/footwear/boots"),
        image: square("1608256246200-53e635b5b65f"),
      },
      {
        label: "Heels",
        href: shop("accessories/footwear/heels"),
        image: square("1543163521-1bf539c55dd2"),
      },
      {
        label: "Formal",
        href: shop("accessories/footwear/shoes"),
        image: square("1614252235316-8c857d38b5f4"),
      },
      {
        label: "Ankle boots",
        href: shop("accessories/footwear/boots"),
        image: square("1531310197839-ccf54634509e"),
      },
    ],
  },
  {
    title: "Finish the look",
    href: shop("accessories"),
    items: [
      {
        label: "Backpacks",
        href: shop("accessories/carry/backpacks"),
        image: square("1553062407-98eeb64c6a62"),
      },
      {
        label: "Handbags",
        href: shop("accessories/carry/handbags"),
        image: square("1594223274512-ad4803739b7c"),
      },
      {
        label: "Watches",
        href: shop("accessories/extras/watches"),
        image: square("1523275335684-37898b6baf30"),
      },
      {
        label: "Caps",
        href: shop("accessories/extras/caps"),
        image: square("1622445275576-721325763afe"),
      },
    ],
  },
];
