"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import type { Bag, BagItem } from "./bag";
import { BagItemRow } from "./bag-item";
import { useAddItem, useBag, useChangeItem } from "./use-bag";

const frame = "grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-4";

export function BagPage() {
  const { data: bag, isVisitor, isError, isFetching, refetch } = useBag();
  const page = "page-gutter flex-1 py-3 lg:py-4";

  if (isVisitor) {
    return (
      <div className={page}>
        <Message
          heading="h1"
          className="bg-white"
          title="Log in to see your bag"
          action={
            <Button asChild>
              <Link href={routes.login(routes.cart)}>Log in</Link>
            </Button>
          }
        >
          Your bag is saved in your account, so it is the same on your phone and your computer.
        </Message>
      </div>
    );
  }
  if (isError) {
    return (
      <div className={page}>
        <Message
          heading="h1"
          className="bg-white"
          title="We could not load your bag"
          action={
            <Button loading={isFetching} onClick={refetch}>
              Try again
            </Button>
          }
        >
          Check your connection. Everything in your bag is safe.
        </Message>
      </div>
    );
  }
  if (!bag) {
    return (
      <div className={page}>
        <BagSkeleton />
      </div>
    );
  }
  return <FilledBag bag={bag} className={page} />;
}

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";

type Removed = {
  item: BagItem;
  /** The place it had in the list. */
  index: number;
  /** Tells whether the removal worked, once that is known. */
  done: Promise<boolean>;
  undoing?: boolean;
  problem?: string;
};

function FilledBag({ bag, className }: { bag: Bag; className: string }) {
  const change = useChangeItem();
  const add = useAddItem();
  const [problems, setProblems] = useState<Record<string, string>>({});
  /** The last removed item, so it can be put back. */
  const [removed, setRemoved] = useState<Removed>();
  const lastChange = useRef(new Map<string, object>());

  // Next.js keeps this page in memory after leaving it. Old messages must not stay in it.
  useEffect(
    () => () => {
      setProblems({});
      setRemoved(undefined);
    },
    [],
  );

  const showProblem = (itemId: string, problem: string) =>
    setProblems((all) => ({ ...all, [itemId]: problem }));

  // Another item may have been removed in the meantime. Its row must stay as it is.
  const updateRemoved = (itemId: string, update: Partial<Removed> | undefined) =>
    setRemoved((last) => (last?.item._id === itemId ? update && { ...last, ...update } : last));

  /** Gives back whether it worked. */
  const changeItem = async ({ _id: itemId }: BagItem, quantity: number) => {
    const thisChange = {};
    lastChange.current.set(itemId, thisChange);
    showProblem(itemId, "");
    try {
      await change({ itemId, quantity });
      return true;
    } catch (error) {
      // A newer change to the same item has its own result.
      if (lastChange.current.get(itemId) === thisChange) showProblem(itemId, messageOf(error));
      return false;
    }
  };

  const removeItem = async (item: BagItem, index: number) => {
    const done = changeItem(item, 0);
    setRemoved({ item, index, done });
    // The item is back in the list, so there is nothing to undo.
    if (!(await done)) updateRemoved(item._id, undefined);
  };

  const undo = async ({ item, done }: Removed) => {
    updateRemoved(item._id, { undoing: true, problem: undefined });
    // Adding it while it is still in the bag would double it.
    if (!(await done)) return;
    const { product, size, quantity } = item;
    try {
      await add({ productId: product._id, size, quantity });
      updateRemoved(item._id, undefined);
    } catch (error) {
      updateRemoved(item._id, { undoing: false, problem: messageOf(error) });
    }
  };

  const undoRow = removed && (
    <li key="removed" className="py-3">
      <RemovedRow
        key={removed.item._id}
        item={removed.item}
        problem={removed.problem}
        loading={removed.undoing ?? false}
        onUndo={() => void undo(removed)}
      />
    </li>
  );

  if (!bag.items.length) {
    return (
      <div className={className}>
        <div className="space-y-3">
          {undoRow && <ul className="panel py-1!">{undoRow}</ul>}
          <Message
            heading="h1"
            className="bg-white"
            title="Your bag is empty"
            action={
              <Button asChild>
                <Link href={routes.products()}>Start shopping</Link>
              </Button>
            }
          >
            Everything you add waits for you here.
          </Message>
        </div>
      </div>
    );
  }

  const place = removed && Math.min(removed.index, bag.items.length);
  return (
    <>
      <div className={className}>
        <div className={frame}>
          <section aria-labelledby="bag" className="panel">
            <h1 id="bag" className="type-h2">
              Shopping bag
            </h1>
            <ul className="mt-2 divide-y divide-line">
              {bag.items.map((item, index) => (
                <Fragment key={item._id}>
                  {place === index && undoRow}
                  <li className="py-5 last:pb-0">
                    <BagItemRow
                      item={item}
                      problem={problems[item._id]}
                      onChange={(quantity) => void changeItem(item, quantity)}
                      onRemove={() => void removeItem(item, index)}
                    />
                  </li>
                </Fragment>
              ))}
              {place === bag.items.length && undoRow}
            </ul>
          </section>
          <Summary bag={bag} />
        </div>
      </div>
      <CheckoutBar bag={bag} />
    </>
  );
}

type RemovedRowProps = {
  item: BagItem;
  problem: string | undefined;
  loading: boolean;
  onUndo: () => void;
};

function RemovedRow({ item, problem, loading, onUndo }: RemovedRowProps) {
  const text = useRef<HTMLParagraphElement>(null);
  // The button that was pressed is gone. Continue from here, for keyboards and screen readers.
  useEffect(() => text.current?.focus({ preventScroll: true }), []);
  const canUndo = item.issue === null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <div className="min-w-0 flex-1">
        <p ref={text} tabIndex={-1} className="type-small wrap-anywhere outline-none">
          <span className="font-semibold">{item.product.title ?? "The product"}</span> was removed
        </p>
        <p role="alert" className="type-small font-medium text-madder">
          {problem}
        </p>
      </div>
      {canUndo && (
        <Button variant="quiet" loading={loading} onClick={onUndo} className="px-3">
          Undo
        </Button>
      )}
    </div>
  );
}

const itemCount = (count: number) => (count === 1 ? "1 item" : `${count} items`);

function Summary({ bag }: { bag: Bag }) {
  return (
    <section aria-labelledby="summary" className="panel lg:sticky lg:top-35">
      <h2 id="summary" className="type-h3">
        Order summary
      </h2>
      <dl className="mt-4 space-y-2.5 tabular-nums">
        <Line label={`Price (${itemCount(bag.totalItems)})`} value={formatPrice(bag.totalPrice)} />
        {bag.discount > 0 && (
          <Line label="Discount" value={`−${formatPrice(bag.discount)}`} className="text-leaf" />
        )}
        <Line label="Delivery" value="Free" className="text-leaf" />
        <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-bold">
          <dt>Total</dt>
          <dd>
            <span role="status">{formatPrice(bag.totalDiscountedPrice)}</span>
          </dd>
        </div>
      </dl>
      <Checkout bag={bag} className="mt-5 max-lg:hidden" />
    </section>
  );
}

type LineProps = { label: string; value: string; className?: string };

const Line = ({ label, value, className }: LineProps) => (
  <div className="flex justify-between gap-4">
    <dt className="text-ink-soft">{label}</dt>
    <dd className={className}>{value}</dd>
  </div>
);

function Checkout({ bag, className }: { bag: Bag; className?: string }) {
  const [notice, setNotice] = useState("");
  useEffect(() => () => setNotice(""), []);
  return (
    <div className={className}>
      {!bag.canCheckout && (
        <p className="mb-3 type-small font-medium text-madder">
          Change or remove the marked items first.
        </p>
      )}
      <Button
        size="lg"
        className="w-full"
        disabled={!bag.canCheckout}
        // Step 14 replaces this with the real checkout.
        onClick={() => setNotice("Checkout is not open yet. Your bag is saved.")}
      >
        Go to checkout
      </Button>
      <p role="status" className="type-small font-medium not-empty:mt-2">
        {notice}
      </p>
    </div>
  );
}

/** On phones, the total and the button stay in reach of the thumb. */
const CheckoutBar = ({ bag }: { bag: Bag }) => (
  <div className="sticky bottom-0 z-20 flex items-end gap-4 border-t border-line bg-white px-3 py-2.5 shadow-float lg:hidden">
    <p className="flex h-13 min-w-0 flex-1 flex-col justify-center tabular-nums">
      <span className="type-caption text-ink-soft">Total</span>
      <span className="text-lg leading-tight font-bold">
        {formatPrice(bag.totalDiscountedPrice)}
      </span>
    </p>
    <Checkout bag={bag} className="flex-[1.4]" />
  </div>
);

const BagSkeleton = () => (
  <div role="status" className={frame}>
    <span className="sr-only">Loading your bag</span>
    <div className="space-y-6 panel">
      <Skeleton className="h-8 w-48" />
      {[1, 2].map((row) => (
        <div key={row} className="flex gap-5">
          <Skeleton className="aspect-4/5 w-22 rounded-md sm:w-28" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-11 w-32" />
          </div>
        </div>
      ))}
    </div>
    <div className="space-y-4 panel">
      <Skeleton className="h-6 w-36" />
      <Skeleton className="h-20" />
      <Skeleton className="h-13" />
    </div>
  </div>
);
