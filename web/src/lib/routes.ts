export const sortOrders = ["newest", "price_low", "price_high", "discount"] as const;
export type SortOrder = (typeof sortOrders)[number];

/** Everything a product list can be narrowed down by. It is kept in the page's address. */
export type ProductQuery = {
  query?: string;
  category?: string;
  color?: string[];
  size?: string[];
  minPrice?: number;
  maxPrice?: number;
  minDiscount?: number;
  stock?: "in_stock";
  sort?: SortOrder;
  page?: number;
};

/** "next" is the page to return to after logging in. The home page is the default. */
const withNext = (path: string, next?: string) =>
  next && next !== "/" ? `${path}?next=${encodeURIComponent(next).replaceAll("%2F", "/")}` : path;

/** "bag" explains on the login page why it opened. */
type LoginReason = "bag";

/** Every address in the shop, so a link can never be mistyped. */
export const routes = {
  home: "/",
  products: ({ page, ...filters }: ProductQuery = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      const text = String(value ?? "");
      if (text) params.set(key, text);
    }
    if (page && page > 1) params.set("page", String(page));
    // Slashes and commas are allowed here, and are easier to read in a shared link.
    const query = String(params).replaceAll("%2F", "/").replaceAll("%2C", ",");
    return query ? `/products?${query}` : "/products";
  },
  product: (id: string) => `/products/${id}`,
  cart: "/cart",
  checkout: "/checkout",
  orderPlaced: (id: string) => `/checkout/placed/${id}`,
  login: (next?: string, reason?: LoginReason) => {
    const path = withNext("/login", next);
    return reason ? `${path}${path.includes("?") ? "&" : "?"}for=${reason}` : path;
  },
  signup: (next?: string) => withNext("/signup", next),
  account: "/account",
  addresses: "/account/addresses",
  password: "/account/password",
  orders: "/account/orders",
} as const;
