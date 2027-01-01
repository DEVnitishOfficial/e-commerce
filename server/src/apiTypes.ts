// What the API answers, by name. The types come from the code that makes each answer.
// "npm run api-types" writes them out for the website, into web/src/lib/api/types.ts.
import type { Stars } from "./models/review.model.ts";
import type { createAddress } from "./services/address.service.ts";
import type { BagIssue, findUserCart } from "./services/cart.service.ts";
import type { getCategoryTree } from "./services/category.service.ts";
import type {
  CouponIssue,
  CouponState,
  getCoupon,
  listBagOffers,
  listOffers,
} from "./services/coupon.service.ts";
import type { getDashboard } from "./services/dashboard.service.ts";
import type {
  countOrders,
  findOrderForShop,
  previewCheckout,
  toPublicOrder,
} from "./services/order.service.ts";
import type { startPayment } from "./services/payment.service.ts";
import type {
  countShopProducts,
  findProductById,
  getFilterValues,
  getShopProduct,
} from "./services/product.service.ts";
import type {
  countReturns,
  getReturnForShop,
  getReturnOptions,
  previewReturn,
  toPublicReturn,
} from "./services/return.service.ts";
import type { getOwnReview, getRatingSummary, listReviews, listReviewsForShop } from "./services/review.service.ts";
import type { getAllUser, toPublicUser } from "./services/user.service.ts";
import type { startSession } from "./controller/auth.controller.ts";
import type { listWishlist } from "./services/wishlist.service.ts";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "./utils/orderStatus.ts";
import type { ReturnKind, ReturnReason, ReturnStatus } from "./utils/returnStatus.ts";
import type { toPage } from "./utils/page.ts";

type Answer<Work extends (...args: never[]) => unknown> = Awaited<ReturnType<Work>>;

export type { BagIssue, CouponIssue, CouponState, OrderStatus, PaymentMethod, PaymentStatus, ReturnKind, ReturnReason, ReturnStatus, Stars };

/** One page of a list. Every list of the API has this shape. */
export type Page<Item> = ReturnType<typeof toPage<Item>>;

export type User = Answer<typeof toPublicUser>;
export type NewSession = Answer<typeof startSession>;
export type Customer = Answer<typeof getAllUser>["content"][number];

export type Address = Answer<typeof createAddress>;

export type Category = Answer<typeof getCategoryTree>[number];
export type Product = Answer<typeof findProductById>;
export type ProductSize = Product["sizes"][number];
/** What can still be chosen in each filter, and how many products each choice shows. */
export type FilterValues = Answer<typeof getFilterValues>;
/** A product with what only the shop may see. */
export type ShopProduct = Answer<typeof getShopProduct>;
export type ProductCounts = Answer<typeof countShopProducts>;

export type Bag = Answer<typeof findUserCart>;
export type BagItem = Bag["items"][number];

/** What customers may know about a coupon. */
export type Offer = Answer<typeof listOffers>[number];
/** An offer with what it does for the bag of this customer. */
export type BagOffer = Answer<typeof listBagOffers>[number];
/** A coupon with what only the shop may see. */
export type ShopCoupon = Answer<typeof getCoupon>;

export type WishlistItem = Answer<typeof listWishlist>["content"][number];
export type CheckoutPreview = Answer<typeof previewCheckout>;

export type Order = Answer<typeof toPublicOrder>;
export type OrderItem = Order["items"][number];
/** What an order keeps of an address. */
export type AddressDetails = Order["shippingAddress"];
/** An order with what only the shop may see. */
export type ShopOrder = Answer<typeof findOrderForShop>;
export type OrderCounts = Answer<typeof countOrders>;

export type Return = Answer<typeof toPublicReturn>;
export type ReturnOptions = Answer<typeof getReturnOptions>;
export type ReturnPreview = Answer<typeof previewReturn>;
/** A return with what only the shop may see. */
export type ShopReturn = Answer<typeof getReturnForShop>;
export type ReturnCounts = Answer<typeof countReturns>;

export type Dashboard = Answer<typeof getDashboard>;

export type PaymentStart = Answer<typeof startPayment>;
/** What Razorpay's window needs for paying an order. */
export type PaymentRequest = NonNullable<PaymentStart["checkout"]>;

export type Review = Answer<typeof listReviews>["content"][number];
export type RatingSummary = Answer<typeof getRatingSummary>;
export type OwnReview = Answer<typeof getOwnReview>;
export type ShopReview = Answer<typeof listReviewsForShop>["content"][number];
