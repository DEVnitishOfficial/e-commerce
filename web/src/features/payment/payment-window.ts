import { ApiError } from "@/lib/api/client";
import { site } from "@/lib/site";
import type { AddressDetails } from "@/features/addresses/address";

/** What the API gives for paying an order. */
export type PaymentRequest = {
  keyId: string;
  gatewayOrderId: string;
  /** In paise, which is what Razorpay counts in. */
  amount: number;
  currency: string;
  secondsLeft: number;
};

/** Proof from Razorpay, which only the API can check. */
export type PaymentProof = { paymentId: string; signature: string };

type RazorpayAnswer = { razorpay_payment_id: string; razorpay_signature: string };
type RazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  timeout: number;
  modal: { ondismiss: () => void; confirm_close: boolean };
  handler: (answer: RazorpayAnswer) => void;
};
declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

const LOAD_TIMEOUT_MS = 15_000;
const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | undefined;

/** Loads Razorpay's script once. Only pages where somebody can pay load it. */
export const loadPaymentWindow = () =>
  (loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    const fail = () => {
      clearTimeout(deadline);
      // The next try starts again.
      script.remove();
      loading = undefined;
      reject(
        new ApiError(0, "The payment window did not open. Check your connection and try again."),
      );
    };
    // On a very slow connection the browser may never say that it failed.
    const deadline = setTimeout(fail, LOAD_TIMEOUT_MS);
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(deadline);
      resolve();
    };
    document.head.append(script);
  }));

type PaymentWindow = {
  request: PaymentRequest;
  orderNumber: string;
  customer: { name: string; email: string; mobile: AddressDetails["mobile"] };
};

/** Opens Razorpay's own window, so card details never touch this website. Null when it was closed. */
export async function openPaymentWindow({ request, orderNumber, customer }: PaymentWindow) {
  await loadPaymentWindow();
  const { Razorpay } = window;
  if (!Razorpay) throw new ApiError(0, "The payment window did not open. Please try again.");
  const { indigo } = getComputedColors();
  return new Promise<PaymentProof | null>((resolve) => {
    new Razorpay({
      key: request.keyId,
      order_id: request.gatewayOrderId,
      amount: request.amount,
      currency: request.currency,
      name: site.name,
      description: `Order ${orderNumber}`,
      prefill: { name: customer.name, email: customer.email, contact: `+91${customer.mobile}` },
      theme: { color: indigo },
      timeout: request.secondsLeft,
      modal: { ondismiss: () => resolve(null), confirm_close: true },
      handler: (answer) =>
        resolve({ paymentId: answer.razorpay_payment_id, signature: answer.razorpay_signature }),
    }).open();
  });
}

// Razorpay's window is outside of our styles, so it gets the colour's value.
const getComputedColors = () => ({
  indigo: getComputedStyle(document.documentElement).getPropertyValue("--color-indigo").trim(),
});
