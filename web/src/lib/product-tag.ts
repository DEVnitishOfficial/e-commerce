/**
 * The name under which everything about one product is cached on the website's server. An address can have
 * the id in capitals, and it is still the same product.
 */
export const productTag = (id: string) => `product-${id.toLowerCase()}`;

/** Every list, filter and menu, which can all change when the shop changes one product. */
export const catalogTag = "catalog";

/** The coupons that everyone may see. */
export const offersTag = "offers";
