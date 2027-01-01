// Written by "npm run api-types" in server/. Do not change it here: it follows the API's own code.

export type BagIssue = "NOT_ENOUGH_STOCK" | "OUT_OF_STOCK" | "UNAVAILABLE";

export type OrderStatus = "CANCELLED" | "CONFIRMED" | "DELIVERED" | "OUT_FOR_DELIVERY" | "PENDING" | "PLACED" | "SHIPPED";

export type PaymentMethod = "COD" | "ONLINE";

export type PaymentStatus = "CANCELLED" | "PAID" | "PENDING" | "REFUNDED" | "REFUND_PENDING";

/** A rating is always one of these, because requests are checked for it. */
export type Stars = 1 | 2 | 3 | 4 | 5;

/** One page of a list. Every list of the API has this shape. */
export type Page<Item> = {
  content: Item[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
};

export type User = {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  mobileNo?: string | null;
  role: "ADMIN" | "USER";
  createdAt: string;
};

export type NewSession = {
  jwt: string;
  user: User;
};

export type Customer = {
  orderCount: number;
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  mobileNo?: string | null;
  role: "ADMIN" | "USER";
  createdAt: string;
};

export type Address = {
  isDefault: boolean;
  firstName: string;
  lastName: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  mobile: string;
  _id: string;
};

export type Category = {
  _id: string;
  name: string;
  path: string;
  children: Category[];
};

export type Product = {
  _id: string;
  title: string;
  description: string;
  brand: string;
  color: string;
  imageUrl: string;
  /** More photos, shown after imageUrl. */
  images: string[];
  price: number;
  discountedPrice: number;
  discountPercent: number;
  sizes: ProductSize[];
  quantity: number;
  category: {
    name: string;
    path: string;
    _id: string;
  };
  averageRating: number;
  ratingCount: number;
  createdAt: string;
};

export type ProductSize = {
  name: string;
  quantity: number;
};

/** What can still be chosen in each filter, and how many products each choice shows. */
export type FilterValues = {
  categories: {
    path: string;
    count: number;
  }[];
  colors: {
    name: string;
    count: number;
  }[];
  sizes: {
    name: string;
    count: number;
  }[];
  price: {
    min: number;
    max: number;
  } | null;
  maxDiscount: number;
};

/** A product with what only the shop may see. */
export type ShopProduct = {
  /** When it was taken out of the shop. Null while it is on sale. */
  hiddenAt: string | null;
  _id: string;
  title: string;
  description: string;
  brand: string;
  color: string;
  imageUrl: string;
  /** More photos, shown after imageUrl. */
  images: string[];
  price: number;
  discountedPrice: number;
  discountPercent: number;
  sizes: ProductSize[];
  quantity: number;
  category: {
    name: string;
    path: string;
    _id: string;
  };
  averageRating: number;
  ratingCount: number;
  createdAt: string;
};

export type ProductCounts = {
  HIDDEN: number;
  LOW_STOCK: number;
  ON_SALE: number;
  SOLD_OUT: number;
};

export type Bag = {
  items: BagItem[];
  totalItems: number;
  totalPrice: number;
  totalDiscountedPrice: number;
  discount: number;
  canCheckout: boolean;
};

export type BagItem = {
  _id: string;
  /** Only the id is left when the product was deleted completely. */
  product: {
    _id: string;
    title: string;
    brand: string;
    color: string;
    imageUrl: string;
    price: number;
    discountedPrice: number;
    discountPercent: number;
  } | {
    _id: string;
    title?: undefined;
    brand?: undefined;
    color?: undefined;
    imageUrl?: undefined;
    price?: undefined;
    discountedPrice?: undefined;
    discountPercent?: undefined;
  };
  size: string;
  quantity: number;
  maxQuantity: number;
  /** For the whole quantity. */
  price: number;
  discountedPrice: number;
  /** The old price of one, when it changed since the customer last changed this item. */
  previousPrice: number | null;
  issue: BagIssue | null;
};

export type WishlistItem = {
  product: Product;
  /** False when the shop has taken it out of sale. Its page does not exist then. */
  isOnSale: boolean;
  /** What it cost when it was saved. Null unless it is cheaper now. */
  previousPrice: number | null;
};

export type CheckoutPreview = {
  canCheckout: boolean;
  shippingAddress: {
    firstName: string;
    lastName: string;
    streetAddress: string;
    city: string;
    state: string;
    zipCode: string;
    mobile: string;
    _id: string;
  } | null;
  paymentMethods: PaymentMethod[];
  items: BagItem[];
  totalItems: number;
  totalPrice: number;
  totalDiscountedPrice: number;
  discount: number;
};

export type Order = {
  _id: string;
  /** Such as "TA-10245". */
  orderNumber: string;
  status: OrderStatus;
  statusHistory: {
    status: OrderStatus;
    at: string;
  }[];
  items: OrderItem[];
  shippingAddress: AddressDetails;
  totalItems: number;
  totalPrice: number;
  totalDiscountedPrice: number;
  discount: number;
  paymentMethod: PaymentMethod;
  /** CANCELLED: nothing was paid, and nothing has to be. */
  paymentStatus: PaymentStatus;
  /** Null for cash on delivery. */
  payment: {
    /** The order ends by itself when it is not paid before this. */
    payBy: string;
    /** Such as "upi" or "card". */
    method: string | null;
    paidAt: string | null;
    refundedAt: string | null;
  } | null;
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  deliveredAt: string | null;
  cancellation: {
    by: "CUSTOMER" | "SHOP" | "SYSTEM";
    reason?: string | null;
  } | null;
  canCancel: boolean;
  createdAt: string;
};

export type OrderItem = {
  _id: string;
  product: string;
  title: string;
  brand: string;
  color: string;
  imageUrl: string;
  size: string;
  quantity: number;
  /** For one piece. */
  unitPrice: number;
  unitDiscountedPrice: number;
};

/** What an order keeps of an address. */
export type AddressDetails = {
  city: string;
  firstName: string;
  lastName: string;
  mobile: string;
  state: string;
  streetAddress: string;
  zipCode: string;
};

/** An order with what only the shop may see. */
export type ShopOrder = {
  canCancel: boolean;
  /** The only status it can get next. Null when it is finished. */
  nextStatus: OrderStatus | null;
  /** For finding the payment in the Razorpay dashboard. Null when nothing was paid online. */
  gatewayPaymentId: string | null;
  /** Null when the account no longer exists. */
  customer: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    mobileNo?: string | null;
  } | null;
  _id: string;
  /** Such as "TA-10245". */
  orderNumber: string;
  status: OrderStatus;
  statusHistory: {
    status: OrderStatus;
    at: string;
  }[];
  items: OrderItem[];
  shippingAddress: AddressDetails;
  totalItems: number;
  totalPrice: number;
  totalDiscountedPrice: number;
  discount: number;
  paymentMethod: PaymentMethod;
  /** CANCELLED: nothing was paid, and nothing has to be. */
  paymentStatus: PaymentStatus;
  /** Null for cash on delivery. */
  payment: {
    /** The order ends by itself when it is not paid before this. */
    payBy: string;
    /** Such as "upi" or "card". */
    method: string | null;
    paidAt: string | null;
    refundedAt: string | null;
  } | null;
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  deliveredAt: string | null;
  cancellation: {
    by: "CUSTOMER" | "SHOP" | "SYSTEM";
    reason?: string | null;
  } | null;
  createdAt: string;
};

export type OrderCounts = {
  CANCELLED: number;
  CONFIRMED: number;
  DELIVERED: number;
  OUT_FOR_DELIVERY: number;
  PENDING: number;
  PLACED: number;
  SHIPPED: number;
};

export type PaymentStart = {
  order: Order;
  checkout: null;
} | {
  order: Order;
  checkout: PaymentRequest;
};

/** What Razorpay's window needs for paying an order. */
export type PaymentRequest = {
  keyId: string;
  gatewayOrderId: string;
  /** In paise, which is what Razorpay counts in. */
  amount: number;
  currency: string;
  secondsLeft: number;
};

export type Review = {
  _id: string;
  /** Shortened, such as "Asha R." */
  name: string;
  rating: Stars | null;
  review: string;
  reviewedAt: string;
};

export type RatingSummary = {
  averageRating: number;
  ratingCount: number;
  breakdown: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
};

export type OwnReview = {
  /** True once the product has been delivered to this customer. */
  canReview: boolean;
  rating: Stars | null;
  review: string | null;
};

export type ShopReview = {
  /** Null when the account no longer exists. */
  customer: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  product: {
    _id: string;
    title: string;
    imageUrl: string;
  } | null;
  _id: string;
  /** Shortened, such as "Asha R." */
  name: string;
  rating: Stars | null;
  review: string;
  reviewedAt: string;
};
