"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { CouponBox, CouponLogin } from "@/features/coupons/coupon-box";
import { useWishlist } from "@/features/wishlist/wishlist-provider";
import { errorMessage } from "@/lib/api/client";
import type { Bag, BagItem } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { BagItemRow } from "./bag-item";
import { Summary, SummaryBar } from "./summary";
import { useAddItem, useBag, useChangeItem, useFailedJoin } from "./use-bag";

const frame = "grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-4";

export function BagPage() {
  const { data: bag, isVisitor, isError, isFetching, refetch } = useBag();
  const page = "page-gutter flex-1 py-3 lg:py-4";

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
  return <LoadedBag bag={bag} isVisitor={isVisitor} className={page} />;
}

type Removed = {
  item: BagItem;
  /** The place it had in the list. */
  index: number;
  /** Tells whether the removal worked, once that is known. */
  done: Promise<boolean>;
  /** Where it went instead. "isNew" is false when it was on the wishlist before. */
  moved?: { isNew: boolean };
  undoing?: boolean;
  problem?: string;
};

/** When the items from before the login could not join this bag. They are still in the browser. */
function FailedJoin() {
  const { hasFailed, tryAgain } = useFailedJoin();
  return (
    <div role="alert">
      {hasFailed && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 rounded-md bg-marigold-wash py-1.5 pr-2 pl-4">
          <p className="min-w-60 flex-1 py-2 type-small font-medium">
            We could not add the items you chose before you logged in. They are safe.
          </p>
          <Button variant="quiet" className="px-3 enabled:hover:bg-white/60" onClick={tryAgain}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

type LoadedBagProps = { bag: Bag; isVisitor: boolean; className: string };

function LoadedBag({ bag, isVisitor, className }: LoadedBagProps) {
  const change = useChangeItem();
  const add = useAddItem();
  const { saved, isKnown, changeQuietly: changeWishlist } = useWishlist();
  const [problems, setProblems] = useState<Record<string, string>>({});
  /** The last removed item, so it can be put back. */
  const [removed, setRemoved] = useState<Removed>();
  /** Items on their way to the wishlist. */
  const [moving, setMoving] = useState<string[]>([]);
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
      if (lastChange.current.get(itemId) === thisChange) showProblem(itemId, errorMessage(error));
      return false;
    }
  };

  const removeItem = async (item: BagItem, index: number, moved?: Removed["moved"]) => {
    const done = changeItem(item, 0);
    setRemoved({ item, index, done, moved });
    // The item is back in the list, so there is nothing to undo.
    if (!(await done)) updateRemoved(item._id, undefined);
  };

  const moveItem = async (item: BagItem, index: number) => {
    const productId = item.product._id;
    // When we do not know, undo leaves it on the wishlist. Nothing that was saved before may get lost.
    const isNew = isKnown && !saved.has(productId);
    showProblem(item._id, "");
    setMoving((all) => [...all, item._id]);
    try {
      await changeWishlist({ productId, isSaved: true });
    } catch (error) {
      showProblem(item._id, errorMessage(error));
      return;
    } finally {
      setMoving((all) => all.filter((id) => id !== item._id));
    }
    await removeItem(item, index, { isNew });
  };

  const undo = async ({ item, done, moved }: Removed) => {
    updateRemoved(item._id, { undoing: true, problem: undefined });
    // Adding it while it is still in the bag would double it.
    if (!(await done)) return;
    const { product, size, quantity } = item;
    try {
      await add({ productId: product._id, size, quantity });
      updateRemoved(item._id, undefined);
      // It is back in the bag. If this fails, it is simply in both.
      if (moved?.isNew) {
        await changeWishlist({ productId: product._id, isSaved: false }).catch(() => null);
      }
    } catch (error) {
      updateRemoved(item._id, { undoing: false, problem: errorMessage(error) });
    }
  };

  const undoRow = removed && (
    <li key="removed" className="py-3">
      <RemovedRow
        key={removed.item._id}
        item={removed.item}
        wasMoved={removed.moved !== undefined}
        problem={removed.problem}
        loading={removed.undoing ?? false}
        onUndo={() => void undo(removed)}
      />
    </li>
  );

  if (!bag.items.length) {
    return (
      <div className={className}>
        <FailedJoin />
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
            {isVisitor ? (
              <>
                Did you fill your bag on another device?{" "}
                <Link href={routes.login(routes.cart)} className="link-stitch text-ink">
                  Log in
                </Link>{" "}
                to see it here.
              </>
            ) : (
              "Everything you add waits for you here."
            )}
          </Message>
        </div>
      </div>
    );
  }

  const checkout = <Checkout canCheckout={bag.canCheckout} isVisitor={isVisitor} />;
  const place = removed && Math.min(removed.index, bag.items.length);
  return (
    <>
      <div className={className}>
        <FailedJoin />
        <div className={frame}>
          <section aria-labelledby="bag" className="panel">
            <h1 id="bag" className="type-h2">
              Shopping bag
            </h1>
            {isVisitor && (
              <p className="mt-1 type-small text-ink-soft">
                <Link href={routes.login(routes.cart, "bag")} className="link-stitch text-ink">
                  Log in
                </Link>{" "}
                to have this bag on all your devices.
              </p>
            )}
            <ul className="mt-2 divide-y divide-line">
              {bag.items.map((item, index) => (
                <Fragment key={item._id}>
                  {place === index && undoRow}
                  <li className="py-5 last:pb-0">
                    <BagItemRow
                      item={item}
                      problem={problems[item._id]}
                      isMoving={moving.includes(item._id)}
                      onChange={(quantity) => void changeItem(item, quantity)}
                      onRemove={() => void removeItem(item, index)}
                      onMove={isVisitor ? undefined : () => void moveItem(item, index)}
                    />
                  </li>
                </Fragment>
              ))}
              {place === bag.items.length && undoRow}
            </ul>
          </section>
          <Summary totals={bag} coupon={isVisitor ? <CouponLogin /> : <CouponBox bag={bag} />}>
            {checkout}
          </Summary>
        </div>
      </div>
      <SummaryBar total={bag.totalDiscountedPrice}>{checkout}</SummaryBar>
    </>
  );
}

type RemovedRowProps = {
  item: BagItem;
  wasMoved: boolean;
  problem: string | undefined;
  loading: boolean;
  onUndo: () => void;
};

function RemovedRow({ item, wasMoved, problem, loading, onUndo }: RemovedRowProps) {
  const text = useRef<HTMLParagraphElement>(null);
  // The button that was pressed is gone. Continue from here, for keyboards and screen readers.
  useEffect(() => text.current?.focus({ preventScroll: true }), []);
  const canUndo = item.issue === null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <div className="min-w-0 flex-1">
        <p ref={text} tabIndex={-1} className="type-small wrap-anywhere outline-none">
          <span className="font-semibold">{item.product.title ?? "The product"}</span>{" "}
          {wasMoved ? "is on your wishlist now" : "was removed"}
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

type CheckoutProps = { canCheckout: boolean; isVisitor: boolean };

const Checkout = ({ canCheckout, isVisitor }: CheckoutProps) =>
  canCheckout ? (
    <Button asChild size="lg" className="w-full">
      <Link href={isVisitor ? routes.login(routes.checkout, "bag") : routes.checkout}>
        Go to checkout
      </Link>
    </Button>
  ) : (
    <>
      <p className="mb-3 type-small font-medium text-madder">
        Change or remove the marked items first.
      </p>
      <Button size="lg" className="w-full" disabled>
        Go to checkout
      </Button>
    </>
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
