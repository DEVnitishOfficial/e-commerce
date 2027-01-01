"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FilterValues } from "@/lib/api/types";
import type { ProductQuery } from "@/lib/routes";
import { FilterFields } from "./filter-fields";
import { useFilters } from "./filter-state";
import { activeFilters, noFilters } from "./filters";

type FilterPanelProps = {
  values: FilterValues;
  /** The category links, which open a new list straight away. */
  children: ReactNode;
};

/** The column beside the list on wide screens. Every change shows at once. */
export function FilterColumn({ values, children }: FilterPanelProps) {
  const { filters, apply } = useFilters();
  return (
    <section aria-label="Filters" className="panel max-lg:hidden">
      {children}
      <FilterFields values={values} filters={filters} onChange={apply} />
    </section>
  );
}

/** On phones, filters open over the list. Several can be chosen before the list changes once. */
export function FilterDialog({ values, children }: FilterPanelProps) {
  const { filters, apply } = useFilters();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ProductQuery>(filters);
  const [clearedTimes, setClearedTimes] = useState(0);
  const count = activeFilters(filters).length;

  // Next.js keeps this page when the customer leaves. Coming back must not show an open panel.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setDraft(filters);
        setOpen(next);
      }}
    >
      <Dialog.Trigger asChild>
        <Button variant="secondary" className="lg:hidden">
          <SlidersHorizontal aria-hidden />
          Filters
          {count > 0 && (
            <>
              <span aria-hidden>({count})</span>
              <span className="sr-only">, {count} chosen</span>
            </>
          )}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/50 lg:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md animate-slide-in flex-col bg-white lg:hidden"
        >
          <div className="flex h-15 shrink-0 items-center justify-between border-b border-line pr-2 pl-5">
            <Dialog.Title className="type-h3">Filters</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close filters">
                <X aria-hidden />
              </Button>
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-4">
            <div
              onClick={(event) => {
                if ((event.target as Element).closest("a")) setOpen(false);
              }}
            >
              {children}
            </div>
            <FilterFields
              key={clearedTimes}
              values={values}
              filters={draft}
              onChange={(change) => setDraft((current) => ({ ...current, ...change }))}
              instantPrice
            />
          </div>
          <div className="flex shrink-0 gap-3 border-t border-line p-4">
            <Button
              variant="secondary"
              onClick={() => {
                setDraft({ ...draft, ...noFilters });
                setClearedTimes(clearedTimes + 1);
              }}
            >
              Clear all
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setOpen(false);
                apply(draft);
              }}
            >
              Show products
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
