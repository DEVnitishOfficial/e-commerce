"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { useUser } from "@/features/account/user";
import { reloadBag } from "@/features/bag/use-bag";
import type { Order } from "@/features/orders/order";
import { formatPrice } from "@/lib/format";
import { loadPaymentWindow } from "./payment-window";
import { usePay, usePaymentProblem } from "./use-pay";

/** The button for an order that is not paid yet. The page draws it again when the order changes. */
export function PaymentDue({ order }: { order: Order }) {
  const { data: customer } = useUser();
  const pay = usePay();
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { text, isPaid } = usePaymentProblem(order._id);

  useEffect(() => {
    // Ready before the button is pressed. When this fails, the button tries again.
    loadPaymentWindow().catch(() => undefined);
    // This goes away when the order is paid or given up. Then its items may be back in the bag.
    return () => reloadBag(queries);
  }, [queries]);

  return (
    <div>
      <div className="has-[p]:mb-4">
        <FormAlert>{text}</FormAlert>
      </div>
      <Button
        size="lg"
        loading={busy}
        disabled={!customer}
        onClick={async () => {
          if (!customer) return;
          setBusy(true);
          await pay(order, customer);
          setBusy(false);
        }}
      >
        {isPaid ? "Check my payment" : `Pay ${formatPrice(order.totalDiscountedPrice)}`}
      </Button>
    </div>
  );
}
