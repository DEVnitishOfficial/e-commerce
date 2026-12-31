import { BadgeIndianRupee, CreditCard, type LucideIcon } from "lucide-react";
import type { PaymentMethod } from "@/features/orders/order";

const texts: Record<PaymentMethod, { icon: LucideIcon; title: string; text: string }> = {
  ONLINE: {
    icon: CreditCard,
    title: "Pay online",
    text: "UPI, card, net banking or wallet, in Razorpay's secure window.",
  },
  COD: {
    icon: BadgeIndianRupee,
    title: "Cash on delivery",
    text: "Pay when your parcel reaches you.",
  },
};

type PaymentMethodsProps = {
  methods: PaymentMethod[];
  chosen: PaymentMethod | undefined;
  onChoose: (method: PaymentMethod) => void;
  disabled: boolean;
};

/** How the customer wants to pay. */
export const PaymentMethods = ({ methods, chosen, onChoose, disabled }: PaymentMethodsProps) => (
  <fieldset className="panel" disabled={disabled}>
    <legend className="float-left type-h3">Payment</legend>
    <ul className="clear-both space-y-3 pt-3">
      {methods.map((method) => {
        const { icon: Icon, title, text } = texts[method];
        return (
          <li
            key={method}
            className="rounded-md border border-line-strong transition-colors hover:border-ink has-checked:border-indigo has-checked:bg-indigo-wash"
          >
            <label className="flex cursor-pointer gap-3 p-4">
              <input
                type="radio"
                name="payment"
                value={method}
                checked={method === chosen}
                onChange={() => onChoose(method)}
                className="mt-0.5 size-5 shrink-0 accent-indigo"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block type-small text-ink-soft">{text}</span>
              </span>
              <Icon aria-hidden className="size-5 shrink-0 text-indigo" />
            </label>
          </li>
        );
      })}
    </ul>
  </fieldset>
);
