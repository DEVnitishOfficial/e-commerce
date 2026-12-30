/** Every address in the shop, so a link can never be mistyped. */
export const routes = {
  home: "/",
  products: (
    filters: {
      query?: string;
      category?: string;
      sort?: "newest" | "discount";
      minDiscount?: number;
      maxPrice?: number;
    } = {},
  ) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) query.set(key, String(value));
    }
    return query.size ? `/products?${query}` : "/products";
  },
  product: (id: string) => `/products/${id}`,
  cart: "/cart",
  account: "/account",
  orders: "/account/orders",
} as const;
