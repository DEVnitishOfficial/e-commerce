import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { User } from "@/features/account/user";
import type { Order } from "@/features/orders/order";
import { orderKey, reloadOrders } from "@/features/orders/use-order";
import { ApiError, errorMessage } from "@/lib/api/client";
import { currentLogin, sessionApi } from "@/lib/api/session";
import { openPaymentWindow, type PaymentRequest } from "./payment-window";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The customer has paid, but we could not hear it from the API. */
class Unconfirmed extends Error {}

/** The customer has paid here, so a lost connection is worth a few more tries. */
async function verify(body: { orderId: string; paymentId: string; signature: string }) {
  const forLogin = currentLogin();
  for (const pause of [1000, 3000, 0]) {
    try {
      const order = await sessionApi<Order>("/api/payments/verify", {
        method: "POST",
        body,
        forLogin,
      });
      if (order.status !== "PENDING") return order;
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) throw error;
    }
    await wait(pause);
  }
  throw new Unconfirmed();
}

const problemKey = (orderId: string) => ["payment-problem", orderId];

/** "text" is empty when nothing went wrong. "isPaid" means that the customer has paid, but we do not know it yet. */
type Problem = { text: string; isPaid: boolean };
const noProblem: Problem = { text: "", isPaid: false };

/** What went wrong with the last try, also when that was on the page before. */
export const usePaymentProblem = (orderId: string) =>
  useQuery<Problem>({ queryKey: problemKey(orderId), queryFn: skipToken }).data ?? noProblem;

/**
 * Lets the customer pay an order. It stays PENDING when they close the window. This never fails, but keeps
 * what went wrong for usePaymentProblem. Safe to repeat: the API first looks whether it was already paid.
 */
export function usePay() {
  const queries = useQueryClient();
  return useCallback(
    async (order: Order, customer: User) => {
      const setProblem = (problem: Problem) => queries.setQueryData(problemKey(order._id), problem);
      setProblem(noProblem);
      try {
        const save = (latest: Order) => {
          queries.setQueryData(orderKey(customer._id, latest._id), latest);
          void reloadOrders(queries);
        };
        const { order: latest, checkout } = await sessionApi<{
          order: Order;
          checkout: PaymentRequest | null;
        }>(`/api/payments/${order._id}`, { method: "POST" });
        if (!checkout) {
          save(latest);
          return;
        }

        const proof = await openPaymentWindow({
          request: checkout,
          orderNumber: order.orderNumber,
          customer: {
            name: `${customer.firstName} ${customer.lastName}`,
            email: customer.email,
            mobile: order.shippingAddress.mobile,
          },
        });
        if (proof) save(await verify({ orderId: order._id, ...proof }));
      } catch (error) {
        setProblem(
          error instanceof Unconfirmed
            ? { text: "We could not confirm your payment yet.", isPaid: true }
            : { text: errorMessage(error), isPaid: false },
        );
        // For example, the time to pay is over.
        void reloadOrders(queries);
      }
    },
    [queries],
  );
}
