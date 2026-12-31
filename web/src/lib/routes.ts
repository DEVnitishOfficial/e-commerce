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
  reviews: (id: string) => `/products/${id}#reviews`,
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
  /** "show" is one of the groups in features/orders/progress.ts. */
  orders: (show = "all", page = 1) => {
    const params = new URLSearchParams();
    if (show !== "all") params.set("show", show);
    if (page > 1) params.set("page", String(page));
    const query = String(params);
    return query ? `/account/orders?${query}` : "/account/orders";
  },
  order: (id: string) => `/account/orders/${id}`,
  /** "show" is one of the groups in features/admin/shop-order.ts. */
  adminOrders: ({ show = "all", search = "", page = 1 } = {}) => {
    const params = new URLSearchParams();
    if (show !== "all") params.set("show", show);
    if (search) params.set("search", search);
    if (page > 1) params.set("page", String(page));
    const query = String(params);
    return query ? `/admin/orders?${query}` : "/admin/orders";
  },
  adminOrder: (id: string) => `/admin/orders/${id}`,
} as const;
