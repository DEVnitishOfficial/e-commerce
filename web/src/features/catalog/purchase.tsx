"use client";

import { createContext, use, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { SizePicker } from "./size-picker";
import { LOW_STOCK, sizeLabel, type Product } from "./types";

type Purchase = {
  product: Product;
  size: string | undefined;
  choose: (size: string) => void;
  sizeMissing: boolean;
  notice: string | undefined;
  add: () => void;
  picker: RefObject<HTMLDivElement | null>;
};

const PurchaseContext = createContext<Purchase | null>(null);

const usePurchase = () => {
  const purchase = use(PurchaseContext);
  if (!purchase) throw new Error("The buying controls need a PurchaseProvider around them");
  return purchase;
};

/** Shares the chosen size between the controls and the bar at the bottom of phones. */
export function PurchaseProvider({ product, children }: { product: Product; children: ReactNode }) {
  const only = product.sizes.length === 1 ? product.sizes[0] : undefined;
  const [size, setSize] = useState(only && only.quantity > 0 ? only.name : undefined);
  const [sizeMissing, setSizeMissing] = useState(false);
  const [notice, setNotice] = useState<string>();
  const picker = useRef<HTMLDivElement>(null);

  const choose = (next: string) => {
    setSize(next);
    setSizeMissing(false);
    setNotice(undefined);
  };
  const add = () => {
    if (!size) {
      setSizeMissing(true);
      picker.current?.scrollIntoView({ block: "center" });
      picker.current
        ?.querySelector<HTMLElement>("[role=radio]:not(:disabled)")
        ?.focus({ preventScroll: true });
      return;
    }
    // Step 13 replaces this with the real shopping bag.
    setNotice("The shopping bag is not open yet, so nothing was added.");
  };

  return (
    <PurchaseContext value={{ product, size, choose, sizeMissing, notice, add, picker }}>
      {children}
    </PurchaseContext>
  );
}

function AddButton({ className }: { className?: string }) {
  const { product, add } = usePurchase();
  const soldOut = product.quantity === 0;
  return (
    <Button size="lg" disabled={soldOut} onClick={add} className={className}>
      {soldOut ? "Sold out" : "Add to bag"}
    </Button>
  );
}

const Notice = ({ className }: { className?: string }) => (
  <p role="status" className={className}>
    {usePurchase().notice}
  </p>
);

export function PurchaseControls() {
  const { product, size, choose, sizeMissing, picker } = usePurchase();
  const chosen = product.sizes.find(({ name }) => name === size);

  return (
    <div className="space-y-5">
      <div ref={picker}>
        <p className="mb-2 font-semibold">
          Size
          {size && <span className="font-normal text-ink-soft">: {sizeLabel(size)}</span>}
        </p>
        {product.sizes.length > 1 && (
          <SizePicker
            sizes={product.sizes}
            value={size}
            onChange={choose}
            error={sizeMissing ? "Choose a size first" : undefined}
          />
        )}
        <p role="status" className="mt-2 type-small font-semibold text-madder empty:hidden">
          {chosen && chosen.quantity <= LOW_STOCK && `Only ${chosen.quantity} left in this size`}
        </p>
      </div>
      <div className="max-lg:hidden">
        <AddButton className="w-full max-w-sm" />
        <Notice className="mt-2 type-small font-medium" />
      </div>
    </div>
  );
}

/** On phones, the price and the button stay in reach of the thumb. */
export function PurchaseBar() {
  const { product } = usePurchase();
  return (
    <div className="sticky bottom-0 z-20 border-t border-line bg-white px-3 py-2.5 shadow-float lg:hidden">
      <Notice className="pb-2 text-center type-small font-medium empty:hidden" />
      <div className="flex items-center gap-4">
        <Price
          price={product.price}
          discountedPrice={product.discountedPrice}
          className="min-w-0 flex-1 flex-col"
        />
        <AddButton className="flex-1" />
      </div>
    </div>
  );
}
