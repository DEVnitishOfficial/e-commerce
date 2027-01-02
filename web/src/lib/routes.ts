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

/** Explains on the login page why it opened. */
export type LoginReason = "bag" | "wishlist" | "password";

/** An address with only the choices that differ from the normal page. */
const listPath = (path: string, choices: Record<string, string>, page: number) => {
  const params = new URLSearchParams(Object.entries(choices).filter(([, value]) => value));
  if (page > 1) params.set("page", String(page));
  const query = String(params);
  return query ? `${path}?${query}` : path;
};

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
  forgotPassword: (next?: string) => withNext("/forgot-password", next),
  account: "/account",
  addresses: "/account/addresses",
  password: "/account/password",
  /** "show" is one of the groups in features/orders/progress.ts. */
  orders: (show = "all", page = 1) =>
    listPath("/account/orders", { show: show === "all" ? "" : show }, page),
  wishlist: (page = 1) => listPath("/account/wishlist", {}, page),
  order: (id: string) => `/account/orders/${id}`,
  returnItems: (orderId: string) => `/account/orders/${orderId}/return`,
  /** "days" is one of the times in features/admin/dashboard.ts. */
  adminDashboard: (days = 30) => listPath("/admin", { days: days === 30 ? "" : String(days) }, 1),
  /** "show" is one of the groups in features/admin/shop-order.ts. */
  adminOrders: ({ show = "all", search = "", page = 1 } = {}) =>
    listPath("/admin/orders", { show: show === "all" ? "" : show, search }, page),
  adminOrder: (id: string) => `/admin/orders/${id}`,
  /** "show" is one of the groups in features/admin/shop-return.ts. */
  adminReturns: ({ show = "all", search = "", page = 1 } = {}) =>
    listPath("/admin/returns", { show: show === "all" ? "" : show, search }, page),
  adminReturn: (id: string) => `/admin/returns/${id}`,
  /** "show" is one of the groups in features/admin/shop-product.ts. */
  adminProducts: ({ show = "all", search = "", page = 1 } = {}) =>
    listPath("/admin/products", { show: show === "all" ? "" : show, search }, page),
  adminProduct: (id: string) => `/admin/products/${id}`,
  adminNewProduct: "/admin/products/new",
  adminCustomers: ({ search = "", page = 1 } = {}) =>
    listPath("/admin/customers", { search }, page),
  adminCoupons: (page = 1) => listPath("/admin/coupons", {}, page),
  adminCoupon: (id: string) => `/admin/coupons/${id}`,
  adminNewCoupon: "/admin/coupons/new",
  /** "product" shows only the reviews of that product. */
  adminReviews: ({ product = "", page = 1 } = {}) => listPath("/admin/reviews", { product }, page),
} as const;
