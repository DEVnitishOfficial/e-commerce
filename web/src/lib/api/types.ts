// Written by "npm run api-types" in server/. Do not change it here: it follows the API's own code.

export type BagIssue = "NOT_ENOUGH_STOCK" | "OUT_OF_STOCK" | "UNAVAILABLE";

/** Why a coupon in the bag saves nothing right now. */
export type CouponIssue = "ALREADY_USED" | "EXPIRED" | "MIN_TOTAL" | "NOT_FIRST_ORDER" | "UNKNOWN" | "USED_UP";

export type CouponState = "ENDED" | "PAUSED" | "PLANNED" | "RUNNING" | "USED_UP";

export type OrderStatus = "CANCELLED" | "CONFIRMED" | "DELIVERED" | "OUT_FOR_DELIVERY" | "PENDING" | "PLACED" | "SHIPPED";

export type PaymentMethod = "COD" | "ONLINE";

export type PaymentStatus = "CANCELLED" | "PAID" | "PENDING" | "REFUNDED" | "REFUND_PENDING";

export type ReturnKind = "REFUND" | "REPLACEMENT";

export type ReturnReason = "CHANGED_MIND" | "DAMAGED" | "NOT_AS_SHOWN" | "WRONG_ITEM" | "WRONG_SIZE";

export type ReturnStatus = "APPROVED" | "CANCELLED" | "COMPLETED" | "RECEIVED" | "REJECTED" | "REQUESTED" | "SHIPPED";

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
  isEmailConfirmed: boolean;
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
  isEmailConfirmed: boolean;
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
  /** What the customer pays, after all discounts. */
  totalDiscountedPrice: number;
  /** From reduced products only. The coupon comes on top. */
  discount: number;
  /** The coupon in the bag. It can stop working, for example when the bag gets smaller. */
  coupon: {
    code: string;
    /** What it saves now, in rupees. Zero when there is an issue. */
    discount: number;
    issue: CouponIssue | null;
    /** Null when there is no such coupon. */
    offer: Offer | null;
  } | null;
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

/** What customers may know about a coupon. */
export type Offer = {
  code: string;
  kind: "AMOUNT" | "PERCENT";
  /** Percent, or whole rupees. */
  value: number;
  /** The most a percentage can save. Null for no limit. */
  maxDiscount: number | null;
  /** The bag must cost at least this much, after product discounts. */
  minTotal: number;
  /** The last day, such as "2027-01-31". Null for no end. */
  endsOn: string | null;
  isFirstOrderOnly: boolean;
};

/** An offer with what it does for the bag of this customer. */
export type BagOffer = {
  /** What it saves with this bag. Zero while the bag is too small. */
  discount: number;
  /** How many rupees the bag is short of. Zero when it can be used. */
  missing: number;
  code: string;
  kind: "AMOUNT" | "PERCENT";
  /** Percent, or whole rupees. */
  value: number;
  /** The most a percentage can save. Null for no limit. */
  maxDiscount: number | null;
  /** The bag must cost at least this much, after product discounts. */
  minTotal: number;
  /** The last day, such as "2027-01-31". Null for no end. */
  endsOn: string | null;
  isFirstOrderOnly: boolean;
};

/** A coupon with what only the shop may see. */
export type ShopCoupon = {
  /** The first day, such as "2027-01-01". */
  startsOn: string;
  /** For all customers together. Null for no limit. */
  maxUses: number | null;
  /** Null for no limit. */
  maxUsesPerCustomer: number | null;
  /** False for a code that the shop does not show to anyone. */
  isPublic: boolean;
  isActive: boolean;
  /** Orders with this coupon, without the cancelled ones. */
  usedCount: number;
  state: CouponState;
  /** Send it back with a change. It is refused when someone else has changed the coupon since. */
  revision: number;
  code: string;
  kind: "AMOUNT" | "PERCENT";
  /** Percent, or whole rupees. */
  value: number;
  /** The most a percentage can save. Null for no limit. */
  maxDiscount: number | null;
  /** The bag must cost at least this much, after product discounts. */
  minTotal: number;
  /** The last day, such as "2027-01-31". Null for no end. */
  endsOn: string | null;
  isFirstOrderOnly: boolean;
  _id: string;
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
  /** What the customer pays, after all discounts. */
  totalDiscountedPrice: number;
  /** From reduced products only. The coupon comes on top. */
  discount: number;
  /** The coupon in the bag. It can stop working, for example when the bag gets smaller. */
  coupon: {
    code: string;
    /** What it saves now, in rupees. Zero when there is an issue. */
    discount: number;
    issue: CouponIssue | null;
    /** Null when there is no such coupon. */
    offer: Offer | null;
  } | null;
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
  /** What the customer pays, after all discounts. */
  totalDiscountedPrice: number;
  /** From reduced products only. The coupon comes on top. */
  discount: number;
  /** Null when none was used. */
  coupon: {
    code: string;
    discount: number;
  } | null;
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
  /** Null until the shop confirms the order. */
  invoice: {
    number: string;
    issuedAt: string;
  } | null;
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  deliveredAt: string | null;
  /** The last day for a return, such as "2027-01-12". Null until the order is delivered. */
  returnUntil: string | null;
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
  /** How many are part of a return. */
  inReturn: number;
  /** How many can be returned now. */
  returnable: number;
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
  /** What the customer pays, after all discounts. */
  totalDiscountedPrice: number;
  /** From reduced products only. The coupon comes on top. */
  discount: number;
  /** Null when none was used. */
  coupon: {
    code: string;
    discount: number;
  } | null;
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
  /** Null until the shop confirms the order. */
  invoice: {
    number: string;
    issuedAt: string;
  } | null;
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  deliveredAt: string | null;
  /** The last day for a return, such as "2027-01-12". Null until the order is delivered. */
  returnUntil: string | null;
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

export type Return = {
  _id: string;
  /** Such as "RT-10012". */
  returnNumber: string;
  order: string;
  orderNumber: string;
  kind: ReturnKind;
  reason: ReturnReason;
  note: string | null;
  items: {
    /** The id of the item in the order. */
    item: string;
    product: string;
    title: string;
    imageUrl: string;
    size: string;
    quantity: number;
    /** Null for a refund. */
    newSize: string | null;
  }[];
  status: ReturnStatus;
  statusHistory: {
    status: ReturnStatus;
    at: string;
  }[];
  /** Null until the shop has approved it. "on" is a calendar day, such as "2027-01-31". */
  pickup: {
    courier: string;
    on: string;
  } | null;
  rejectedBecause: string | null;
  /** Null for a replacement. */
  refund: {
    method: "ONLINE" | "UPI";
    amount: number;
    /** Null when the money goes back the way it was paid. */
    upiId: string | null;
    /** For finding the money at the bank. */
    reference: string | null;
    refundedAt: string | null;
  } | null;
  /** The parcel with the replacement. */
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  canCancel: boolean;
  createdAt: string;
};

export type ReturnOptions = {
  /** UPI: the order was paid in cash, so we need to know where to send the money. */
  refundMethod: "ONLINE" | "UPI";
  items: {
    _id: string;
    /** What is in stock for a replacement. */
    sizes: {
      name: string;
      quantity: number;
    }[];
  }[];
};

export type ReturnPreview = {
  refundAmount: number;
};

/** A return with what only the shop may see. */
export type ShopReturn = {
  nextStep: "APPROVE" | "DELIVER" | "RECEIVE" | "REFUND" | "SHIP" | null;
  canReject: boolean;
  /** Null until the items are back. */
  isRestocked: boolean | null;
  /** Where the courier picks up, and brings a replacement to. */
  address: AddressDetails | null;
  deliveredAt: string | null;
  customer: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    mobileNo?: string | null;
  } | null;
  _id: string;
  /** Such as "RT-10012". */
  returnNumber: string;
  order: string;
  orderNumber: string;
  kind: ReturnKind;
  reason: ReturnReason;
  note: string | null;
  items: {
    /** The id of the item in the order. */
    item: string;
    product: string;
    title: string;
    imageUrl: string;
    size: string;
    quantity: number;
    /** Null for a refund. */
    newSize: string | null;
  }[];
  status: ReturnStatus;
  statusHistory: {
    status: ReturnStatus;
    at: string;
  }[];
  /** Null until the shop has approved it. "on" is a calendar day, such as "2027-01-31". */
  pickup: {
    courier: string;
    on: string;
  } | null;
  rejectedBecause: string | null;
  /** Null for a replacement. */
  refund: {
    method: "ONLINE" | "UPI";
    amount: number;
    /** Null when the money goes back the way it was paid. */
    upiId: string | null;
    /** For finding the money at the bank. */
    reference: string | null;
    refundedAt: string | null;
  } | null;
  /** The parcel with the replacement. */
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string | null;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  canCancel: boolean;
  createdAt: string;
};

export type ReturnCounts = {
  APPROVED: number;
  CANCELLED: number;
  COMPLETED: number;
  RECEIVED: number;
  REJECTED: number;
  REQUESTED: number;
  SHIPPED: number;
};

export type Dashboard = {
  current: {
    sales: number;
    orders: number;
    /** Sent back for returns in this time, also when the order is older. */
    refunded: number;
  };
  /** The same number of days before, until the same time of the day. */
  previous: {
    sales: number;
    orders: number;
    /** Sent back for returns in this time, also when the order is older. */
    refunded: number;
  };
  /** Every day, the oldest first, also those without orders. */
  daily: {
    day: string;
    sales: number;
    orders: number;
  }[];
  bestSellers: {
    _id: string;
    title: string;
    imageUrl: string;
    pieces: number;
  }[];
  /** What sells most comes first, because it is missed most. */
  runningLow: {
    pieces: number;
    _id: string;
    title: string;
    imageUrl: string;
    sizes: {
      name: string;
      quantity: number;
    }[];
  }[];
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
