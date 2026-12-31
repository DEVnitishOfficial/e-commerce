import type { AddressDetails } from "@/features/addresses/address";

/** PENDING is waiting for an online payment. The order is not placed yet. */
export type OrderStatus =
  "PENDING" | "PLACED" | "CONFIRMED" | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";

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

export type Order = {
  _id: string;
  /** Such as "TA-10245". */
  orderNumber: string;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: string }[];
  items: OrderItem[];
  shippingAddress: AddressDetails;
  totalItems: number;
  totalPrice: number;
  totalDiscountedPrice: number;
  discount: number;
  paymentMethod: PaymentMethod;
  /** CANCELLED: nothing was paid, and nothing has to be. */
  paymentStatus: "PENDING" | "PAID" | "CANCELLED" | "REFUND_PENDING" | "REFUNDED";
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
    trackingUrl?: string;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  deliveredAt: string | null;
  cancellation: { by: "CUSTOMER" | "SHOP" | "SYSTEM"; reason?: string } | null;
  canCancel: boolean;
  createdAt: string;
};

export type PaymentMethod = "ONLINE" | "COD";
