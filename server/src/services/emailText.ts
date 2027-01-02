import env from "../config/env.ts";
import type { Order } from "../models/order.model.ts";
import type { Return } from "../models/return.model.ts";
import type { OrderEmail, ReturnEmail } from "../utils/emailKind.ts";
import { lastReturnDay } from "../utils/returnStatus.ts";
import type { Id } from "../utils/types.ts";
import type { Block, Content } from "./emailLayout.ts";

// What each email says. Everything comes from the order as it is when the email is sent.

/** "firstName" is undefined until the address is confirmed. */
type Reader = { firstName?: string };
type WithId = { _id: Id };

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const longDay = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** "2027-01-31" becomes "Sunday, 31 January". */
const showDay = (day: string) => longDay.format(new Date(`${day}T00:00:00Z`));

const page = (path: string) => new URL(path, env.CLIENT_URLS[0]).href;
const sizeText = (size: string) => (size === "ONE SIZE" ? "One size" : `Size ${size}`);
const hello = (text: string, { firstName }: Reader) => (firstName ? `${text}, ${firstName}` : text);

const orderItems = ({ items }: Order): Block => ({
  items: items.map(({ title, size, quantity, imageUrl, unitDiscountedPrice }) => ({
    title,
    details: `${sizeText(size)}, quantity ${quantity}`,
    imageUrl,
    amount: money.format(unitDiscountedPrice * quantity),
  })),
});

const shipmentBlocks = (shipment: Order["shipment"]): Block[] =>
  shipment
    ? [
        {
          facts: [
            ["Arrives by", showDay(shipment.expectedDelivery)],
            ["Courier", shipment.courier],
            ["Tracking number", shipment.trackingNumber],
          ],
        },
        ...(shipment.trackingUrl ? [{ link: `Track it at ${shipment.courier}`, url: shipment.trackingUrl }] : []),
      ]
    : [];

// Someone can sign up with the address of another person. That person must not get a text from a stranger that looks
// as if it came from the shop. So the name and the address are only written to a confirmed address.
const addressFact = ({ shippingAddress: to }: Order, { firstName }: Reader): [string, string][] =>
  firstName
    ? [
        [
          "Delivery to",
          `${to.firstName} ${to.lastName}\n${to.streetAddress}\n${to.city}, ${to.state} ${to.zipCode}`,
        ],
      ]
    : [];

const moneyAfterCancelling = (order: Order) => {
  const total = money.format(order.totalDiscountedPrice);
  if (order.paymentStatus === "REFUND_PENDING") {
    return `We are sending ${total} back the way you paid. Your bank can take 5 to 7 working days to show it.`;
  }
  if (order.paymentStatus === "REFUNDED") return `We sent ${total} back the way you paid.`;
  return "You have nothing to pay.";
};

const orderEmail = (kind: OrderEmail, order: Order & WithId, reader: Reader): Content => {
  const { orderNumber } = order;
  const total = money.format(order.totalDiscountedPrice);
  const follow: Block = { button: "Follow your order", url: page(`/account/orders/${order._id}`) };
  const see: Block = { ...follow, button: "See your order" };
  const isCash = order.paymentMethod === "COD";

  if (kind === "ORDER_PLACED") {
    const text = "We check it now, and write to you again when it is on its way.";
    return {
      subject: `Your order ${orderNumber} is placed`,
      title: hello("Thank you", reader),
      preview: text,
      blocks: [
        { text: `Your order ${orderNumber} is placed. ${text}` },
        orderItems(order),
        {
          facts: [
            ...(order.coupon?.discount
              ? [[`Coupon ${order.coupon.code}`, `−${money.format(order.coupon.discount)}`] as [string, string]]
              : []),
            ["Total", total],
            ["Payment", isCash ? "In cash when it arrives" : "Paid online"],
            ...addressFact(order, reader),
          ],
        },
        follow,
      ],
    };
  }
  if (kind === "ORDER_SHIPPED") {
    return {
      subject: `Your order ${orderNumber} is on its way`,
      title: "Your order is on its way",
      preview: order.shipment ? `It arrives by ${showDay(order.shipment.expectedDelivery)}.` : "We sent it today.",
      blocks: [...shipmentBlocks(order.shipment), orderItems(order), follow],
    };
  }
  if (kind === "ORDER_OUT_FOR_DELIVERY") {
    const text = isCash
      ? `The courier is bringing it. Please have ${total} in cash ready.`
      : "The courier is bringing it. It is already paid, so you do not need any money.";
    return {
      subject: `Your order ${orderNumber} is out for delivery`,
      title: "Your order arrives soon",
      preview: text,
      blocks: [{ text }, orderItems(order), follow],
    };
  }
  if (kind === "ORDER_DELIVERED") {
    const until = showDay(lastReturnDay(order.deliveredAt ?? new Date()));
    const text = `Is something wrong or the wrong size? You can return it until ${until}, with free pickup.`;
    return {
      subject: `Your order ${orderNumber} was delivered`,
      title: "Your order was delivered",
      preview: text,
      blocks: [
        { text: `We hope you like it. ${text}` },
        orderItems(order),
        see,
        { text: "On the page of your order you can also download the invoice and write a review." },
      ],
    };
  }
  if (kind === "ORDER_REFUNDED") {
    const text = `We sent ${total} back the way you paid. Your bank can take 5 to 7 working days to show it.`;
    return {
      subject: `Your money for order ${orderNumber} is on its way`,
      title: `We sent you ${total}`,
      preview: text,
      blocks: [{ text }, see],
    };
  }

  const { by, reason } = order.cancellation ?? {};
  // A reason that the customer wrote is not repeated.
  const why = {
    CUSTOMER: "You cancelled this order.",
    SHOP: `We had to cancel this order.${reason ? ` The reason: ${reason}` : ""}`,
    SYSTEM: "It was not paid in time, so the items are back in your bag.",
  }[by ?? "CUSTOMER"];
  return {
    subject: `Your order ${orderNumber} was cancelled`,
    title: "Your order was cancelled",
    preview: why,
    blocks: [{ text: `${why}\n\n${moneyAfterCancelling(order)}` }, orderItems(order), see],
  };
};

const returnEmail = (kind: ReturnEmail, found: Return): Content => {
  const { returnNumber, pickup, refund } = found;
  const isRefund = found.kind === "REFUND";
  const amount = money.format(refund?.amount ?? 0);
  const items: Block = {
    items: found.items.map(({ title, size, newSize, quantity, imageUrl }) => ({
      title,
      details: `${sizeText(size)}, quantity ${quantity}${newSize && newSize !== size ? `. New: ${sizeText(newSize)}` : ""}`,
      imageUrl,
    })),
  };
  const see: Block = { button: "See your return", url: page(`/account/orders/${found.order}`) };

  if (kind === "RETURN_REQUESTED") {
    const text = "We look at it now, and write to you again with the day of the pickup.";
    return {
      subject: `We have your return ${returnNumber}`,
      title: "We have your request",
      preview: text,
      blocks: [
        { text: `You want to return items of order ${found.orderNumber}. ${text}` },
        items,
        { facts: [["You get", isRefund ? amount : "A replacement"]] },
        see,
      ],
    };
  }
  if (kind === "RETURN_APPROVED") {
    const on = pickup ? showDay(pickup.on) : "soon";
    return {
      subject: `Pickup for your return ${returnNumber}: ${on}`,
      title: `We pick it up on ${on}`,
      preview: "Please have the items packed and ready.",
      blocks: [
        { text: "Please have these items packed and ready. The pickup is free." },
        items,
        { facts: [["Day", on], ["Courier", pickup?.courier ?? ""]] },
        see,
      ],
    };
  }
  if (kind === "RETURN_REJECTED") {
    const text = `The reason: ${found.rejectedBecause ?? ""}`;
    return {
      subject: `About your return ${returnNumber}`,
      title: "We cannot accept this return",
      preview: text,
      blocks: [{ text }, items, see],
    };
  }
  if (kind === "RETURN_SHIPPED") {
    return {
      subject: `Your replacement for ${found.orderNumber} is on its way`,
      title: "Your replacement is on its way",
      preview: found.shipment ? `It arrives by ${showDay(found.shipment.expectedDelivery)}.` : "We sent it today.",
      blocks: [...shipmentBlocks(found.shipment), items, see],
    };
  }
  const isUpi = refund?.method === "UPI";
  const text = isUpi
    ? `We sent ${amount} to your UPI id.`
    : `We sent ${amount} back the way you paid. Your bank can take 5 to 7 working days to show it.`;
  return {
    subject: `Your refund of ${amount} for return ${returnNumber}`,
    title: `We sent you ${amount}`,
    preview: text,
    blocks: [{ text }, ...(refund?.reference ? [{ facts: [["Reference", refund.reference]] } as Block] : []), items, see],
  };
};

// The secret is behind "#". Browsers never send that part to a server, so it is in no log.
const confirmEmail = (token: string): Content => ({
  subject: `Confirm your email address for ${env.SHOP_NAME}`,
  title: "Is this your email address?",
  preview: "Confirm it, so that you get every message about your orders.",
  blocks: [
    { text: `Someone created an account at ${env.SHOP_NAME} with this address. If that was you, please confirm it.` },
    { button: "Confirm my email", url: page(`/confirm-email#token=${token}`) },
    { text: "The link works for 3 days. If it was not you, you can ignore this email." },
  ],
});

const passwordReset = (token: string): Content => ({
  subject: "Choose a new password",
  title: "Choose a new password",
  preview: "The link works once, for one hour.",
  blocks: [
    { text: "Someone asked for a new password for your account. If that was you, choose one here." },
    { button: "Choose a new password", url: page(`/reset-password#token=${token}`) },
    {
      text: "The link works once, for one hour. If it was not you, you can ignore this email. Your password stays as it is.",
    },
  ],
});

const passwordChanged = (): Content => ({
  subject: "Your password was changed",
  title: "Your password was changed",
  preview: "If this was not you, please choose a new one now.",
  blocks: [
    { text: "Every other phone and computer is logged out of your account." },
    { text: "If this was not you, someone knows your password. Please choose a new one now." },
    { link: "This was not me", url: page("/forgot-password") },
  ],
});

export { confirmEmail, orderEmail, passwordChanged, passwordReset, returnEmail };
