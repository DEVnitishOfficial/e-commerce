"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Message } from "@/components/ui/message";
import { AddressText } from "@/features/addresses/address-text";
import { Section, Shipment } from "@/features/orders/order-parts";
import { Timeline } from "@/features/orders/timeline";
import { ReturnItems } from "@/features/returns/return-items";
import { returnTimeline } from "@/features/returns/return-text";
import { ApiError } from "@/lib/api/client";
import type { ShopReturn } from "@/lib/api/types";
import { formatDate, formatDateTime } from "@/lib/format";
import { routes } from "@/lib/routes";
import { AdminSkeleton } from "./admin-frame";
import { UpdateFailed } from "./admin-list";
import { CustomerText } from "./customer-text";
import { RejectReturn } from "./reject-return";
import { ReturnStep } from "./return-step";
import { returnAim, shopReasonText, shopReturnBadge } from "./shop-return";
import { useReturnAction, useShopReturn, type ReturnAction } from "./use-shop-returns";

/** One return as the shop sees it: what to do next, and everything needed to do it. */
export function ShopReturnDetails({ id }: { id: string }) {
  const { data: found, isError, error, isFetching, refetch } = useShopReturn(id);

  if (found) {
    return (
      <>
        {isError && (
          <UpdateFailed busy={isFetching} retry={refetch} className="mb-3 panel lg:mb-4">
            We could not update this page. The return may have changed.
          </UpdateFailed>
        )}
        <Details found={found} />
      </>
    );
  }
  if (!isError) return <AdminSkeleton />;
  return (
    <div className="panel">
      <BackLink />
      {error instanceof ApiError && [400, 404].includes(error.status) ? (
        <Message heading="h1" title="We could not find this return">
          Check the link, or search for its number.
        </Message>
      ) : (
        <Message
          heading="h1"
          title="We could not load this return"
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Message>
      )}
    </div>
  );
}

const BackLink = () => (
  <Link
    href={routes.adminReturns()}
    className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 type-small font-medium underline-offset-4 hover:underline"
  >
    <ChevronLeft aria-hidden className="size-4" />
    All returns
  </Link>
);

function Details({ found }: { found: ShopReturn }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { label, tone } = shopReturnBadge[found.status];
  const act = useReturnAction(found._id);
  const [problem, setProblem] = useState("");

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(""), []);

  const run = async (action: ReturnAction) => {
    setProblem("");
    let isDone = false;
    try {
      await act.mutateAsync(action);
      isDone = true;
    } catch (error) {
      // The customer or a colleague was faster. Trying again cannot help, so the page explains it.
      if (!(error instanceof ApiError && error.status === 409)) throw error;
      setProblem("This return was changed in the meantime. Please look at its status again.");
    }
    // The button that was pressed is gone, so the keyboard goes on at the top, beside the new status.
    heading.current?.focus();
    return isDone;
  };

  return (
    <div className="space-y-3 lg:space-y-4">
      <div className="panel">
        <BackLink />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1 ref={heading} tabIndex={-1} className="type-h2 outline-none">
                Return {found.returnNumber}
              </h1>
              <p role="status">
                <Badge tone={tone}>{label}</Badge>
              </p>
            </div>
            <p className="mt-1 text-ink-soft">
              {returnAim(found)}, asked for on {formatDateTime(found.createdAt)}
            </p>
          </div>
          {found.canReject && <RejectReturn found={found} run={run} />}
        </div>
        <div className="mt-5">
          <FormAlert>{problem}</FormAlert>
        </div>
        <div className="mt-5 border-t border-line">
          <Section id="next-step" title="Next step" className="pb-0">
            {/* A new status starts with an empty form and without the last problem. */}
            <ReturnStep
              key={`${found.status} ${found.pickup?.on} ${found.pickup?.courier}`}
              found={found}
              run={run}
            />
          </Section>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-4">
        <div className="panel">
          <Section id="items" title="Items that come back" className="pt-0">
            <ReturnItems items={found.items} />
            {found.isRestocked !== null && (
              <p className="mt-4 text-ink-soft">
                {found.isRestocked
                  ? "They are back in stock."
                  : "They were not put back into stock."}
              </p>
            )}
          </Section>
          <Section id="reason" title="Reason" divided className="pb-0">
            <p className="font-medium">{shopReasonText[found.reason]}</p>
            {found.note && <p className="mt-1 wrap-anywhere whitespace-pre-line">{found.note}</p>}
          </Section>
        </div>
        <div className="panel">
          <Section id="order" title="Order" className="pt-0">
            <Link href={routes.adminOrder(found.order)} className="link-stitch">
              {found.orderNumber}
            </Link>
            {found.deliveredAt && (
              <p className="mt-1 text-ink-soft">Delivered on {formatDate(found.deliveredAt)}</p>
            )}
          </Section>
          {found.address && (
            <Section id="address" title="Pick up from" divided>
              <AddressText address={found.address} />
            </Section>
          )}
          <Section id="customer" title="Customer" divided>
            <CustomerText customer={found.customer} />
          </Section>
          {found.shipment && (
            <div className="border-t border-line">
              <Shipment shipment={found.shipment} />
            </div>
          )}
          <Section id="progress" title="Progress" divided className="pb-0">
            <Timeline steps={returnTimeline(found)} />
            {found.rejectedBecause && (
              <p className="text-ink-soft">Reason: {found.rejectedBecause}</p>
            )}
            {found.refund?.reference && (
              <p className="type-small text-ink-soft">
                Refund reference:{" "}
                <span className="wrap-anywhere select-all">{found.refund.reference}</span>
              </p>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
