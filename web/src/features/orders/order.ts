import type { AddressDetails } from "@/features/addresses/address";

export type OrderStatus =
  "PLACED" | "CONFIRMED" | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";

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
  paymentStatus: "PENDING" | "PAID" | "CANCELLED";
  shipment: {
    courier: string;
    trackingNumber: string;
    trackingUrl?: string;
    /** A calendar day, such as "2027-01-05". */
    expectedDelivery: string;
  } | null;
  deliveredAt: string | null;
  cancellation: { by: "CUSTOMER" | "SHOP"; reason?: string } | null;
  canCancel: boolean;
  createdAt: string;
};

export type PaymentMethod = "COD";
