"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tracking } from "@/features/orders/order-parts";
import { Timeline } from "@/features/orders/timeline";
import { ApiError } from "@/lib/api/client";
import type { Order, Return } from "@/lib/api/types";
import { ReturnItems } from "./return-items";
import { reasonText, returnBadge, returnText, returnTimeline } from "./return-text";
import { useCancelReturn, useReturns } from "./use-returns";

/** Everything that was sent back from this order, and where it is now. */
export function OrderReturns({ order }: { order: Order }) {
  const { data, isError, isFetching, refetch } = useReturns(order._id);
  const isExpected = order.items.some(({ inReturn }) => inReturn > 0);
  if (!data && !isExpected) return null;
  if (data && !data.length) return null;

  return (
    <section aria-labelledby="returns" className="mt-5 border-t border-line pt-5">
      <h2 id="returns" className="mb-4 type-h3">
        {data && data.length > 1 ? "Your returns" : "Your return"}
      </h2>
      {data ? (
        <ul className="space-y-4">
          {data.map((found) => (
            <ReturnCard key={found._id} found={found} />
          ))}
        </ul>
      ) : isError ? (
        <div className="flex flex-wrap items-center gap-4">
          <p>We could not load your return. It is safe.</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div role="status">
          <span className="sr-only">Loading your return</span>
          <Skeleton className="h-60" />
        </div>
      )}
    </section>
  );
}

function ReturnCard({ found }: { found: Return }) {
  const { label, tone } = returnBadge[found.status];
  const heading = useRef<HTMLHeadingElement>(null);
  const cancel = useCancelReturn();
  const [problem, setProblem] = useState("");

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(""), []);

  return (
    <li className="rounded-md border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">
            {found.kind === "REFUND" ? "Refund" : "Replacement"} {found.returnNumber}
          </h3>
          <p className="type-small text-ink-soft">{reasonText[found.reason]}</p>
        </div>
        {found.canCancel && (
          <ConfirmDialog
            trigger={
              <Button size="sm" variant="secondary">
                Cancel return
              </Button>
            }
            title={`Cancel return ${found.returnNumber}?`}
            confirmLabel="Cancel return"
            cancelLabel="Keep return"
            onConfirm={async () => {
              setProblem("");
              try {
                await cancel.mutateAsync(found._id);
              } catch (error) {
                // The shop was faster. Asking again cannot help, so the page explains it.
                if (!(error instanceof ApiError && error.status === 409)) throw error;
                setProblem(error.message);
              }
              // The button is gone, so the keyboard goes on beside the new status.
              heading.current?.focus();
            }}
          >
            You keep the items. You can ask again while the time for returns is open.
          </ConfirmDialog>
        )}
      </div>
      <p role="alert" className="type-small font-medium text-madder not-empty:mt-3">
        {problem}
      </p>
      <div role="status" className="mt-4">
        <Badge tone={tone}>{label}</Badge>
        <p className="mt-2 max-w-prose font-medium wrap-anywhere">{returnText(found)}</p>
      </div>
      {found.refund?.upiId && found.refund.reference && (
        <p className="mt-1 type-small text-ink-soft">
          Bank reference: <span className="select-all">{found.refund.reference}</span>
        </p>
      )}
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <ReturnItems items={found.items} />
          {found.shipment && <Tracking shipment={found.shipment} />}
        </div>
        <Timeline steps={returnTimeline(found)} />
      </div>
    </li>
  );
}
