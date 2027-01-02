"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/features/account/user";
import { ProductRail, ProductRailSkeleton } from "@/features/catalog/product-rail";
import { api } from "@/lib/api/client";
import type { Product } from "@/lib/api/types";
import { forgetViews, restoreViews, useRecentIds } from "./recent-list";

const useProducts = (path: "by-ids" | "similar", ids: string[]) =>
  useQuery({
    queryKey: ["products", path, ids],
    queryFn: () => api<Product[]>(`/api/products/${path}`, { query: { ids: ids.join(",") } }),
    enabled: ids.length > 0,
    staleTime: 60_000,
    // Looking at one more product changes the list only a little.
    placeholderData: keepPreviousData,
  });

type RecentRowProps = {
  /** The product that is open right now. */
  except?: string;
};

/** What was looked at in this browser. Not there for a new visitor. */
export function RecentRow({ except }: RecentRowProps) {
  const { data: user } = useUser();
  // After logging out, "Undo" must not bring back what the customer looked at. That also counts for what
  // was cleared before we knew who this is.
  const person = user === undefined ? "unknown" : (user?._id ?? "visitor");
  return <RecentProducts key={person} except={except} />;
}

function RecentProducts({ except }: RecentRowProps) {
  const all = useRecentIds();
  const ids = all.filter((id) => id !== except);
  const { data, isPending, isError } = useProducts("by-ids", ids);
  const [cleared, setCleared] = useState<string[]>();

  // Next.js keeps this page in memory after leaving it. The old message must not stay in it.
  useEffect(() => () => setCleared(undefined), []);

  if (cleared && !ids.length) {
    return (
      <ClearedRow
        onUndo={() => {
          restoreViews(cleared);
          setCleared(undefined);
        }}
      />
    );
  }
  // While another list is loading, the products of the last one are still here, in their old order.
  const products = data && ids.flatMap((id) => data.find(({ _id }) => _id === id) ?? []);
  return (
    <Row
      title="Recently viewed"
      products={products}
      isHidden={!ids.length || isError || (!isPending && !products?.length)}
      action={
        <Button
          variant="quiet"
          size="md"
          className="-my-2 -mr-3 px-3"
          onClick={() => {
            setCleared(all);
            forgetViews();
          }}
        >
          Clear<span className="sr-only"> recently viewed products</span>
        </Button>
      }
    />
  );
}

function ClearedRow({ onUndo }: { onUndo: () => void }) {
  const text = useRef<HTMLParagraphElement>(null);
  // The button that was pressed is gone. Continue from here, for keyboards and screen readers.
  useEffect(() => text.current?.focus({ preventScroll: true }), []);
  return (
    <div className="flex items-center justify-between gap-4 panel">
      <p ref={text} tabIndex={-1} className="min-w-0 outline-none">
        Your recently viewed products were cleared
      </p>
      <Button variant="quiet" className="px-3" onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}

/** Products like the ones that were looked at last, without those themselves. */
export function RecommendedRow() {
  const ids = useRecentIds();
  const { data, isPending, isError } = useProducts("similar", ids);
  // While another list is loading, the last one can still have a product that was just opened.
  const products = data?.filter(({ _id }) => !ids.includes(_id));
  return (
    <Row
      title="Recommended for you"
      products={products}
      isHidden={!ids.length || isError || (!isPending && !products?.length)}
    />
  );
}

type RowProps = {
  title: string;
  /** Undefined while loading. */
  products: Product[] | undefined;
  /** These rows are an extra. Without products, or when they do not load, the page is complete without them. */
  isHidden: boolean;
  action?: ReactNode;
};

function Row({ title, products, isHidden, action }: RowProps) {
  const id = useId();
  if (isHidden) return null;
  return (
    <section aria-labelledby={id} className="panel">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={id} className="type-h2">
          {title}
        </h2>
        {action}
      </div>
      {products ? <ProductRail label={title} products={products} /> : <ProductRailSkeleton />}
    </section>
  );
}
