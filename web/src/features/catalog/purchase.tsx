"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { useUser } from "@/features/account/user";
import { useAddToBag } from "@/features/bag/bag-panel";
import { HeartButtonLarge } from "@/features/wishlist/heart-button";
import type { Product } from "@/lib/api/types";
import { LOW_STOCK, sizeLabel } from "@/lib/stock";
import { waitingForBag } from "@/lib/waiting";
import { SizePicker } from "./size-picker";

type Purchase = {
  product: Product;
  size: string | undefined;
  choose: (size: string) => void;
  sizeMissing: boolean;
  /** Why the last try did not work. */
  problem: string | undefined;
  adding: boolean;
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
  const [problem, setProblem] = useState<string>();
  const [adding, setAdding] = useState(false);
  const addToBag = useAddToBag();
  const { data: user } = useUser();
  const isCustomer = Boolean(user);
  const picker = useRef<HTMLDivElement>(null);

  const choose = (next: string) => {
    setSize(next);
    setSizeMissing(false);
    setProblem(undefined);
  };
  const send = useCallback(
    async (chosen: string) => {
      setAdding(true);
      setProblem(undefined);
      setProblem(await addToBag(product._id, chosen));
      setAdding(false);
    },
    [addToBag, product._id],
  );

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(undefined), []);

  // A visitor pressed the button, logged in and came back. Finish what they started.
  useEffect(() => {
    if (!isCustomer) return;
    const waiting = waitingForBag.take(product._id);
    if (!waiting) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSize(waiting);
    void send(waiting);
  }, [isCustomer, product._id, send]);

  const add = () => {
    if (!size) {
      setSizeMissing(true);
      picker.current?.scrollIntoView({ block: "center" });
      picker.current
        ?.querySelector<HTMLElement>("[role=radio]:not(:disabled)")
        ?.focus({ preventScroll: true });
      return;
    }
    void send(size);
  };

  return (
    <PurchaseContext value={{ product, size, choose, sizeMissing, problem, adding, add, picker }}>
      {children}
    </PurchaseContext>
  );
}

function AddButton({ className }: { className?: string }) {
  const { product, add, adding } = usePurchase();
  const soldOut = product.quantity === 0;
  return (
    <Button size="lg" disabled={soldOut} loading={adding} onClick={add} className={className}>
      {soldOut ? "Sold out" : "Add to bag"}
    </Button>
  );
}

const Problem = ({ className }: { className?: string }) => (
  <p role="status" className={className}>
    {usePurchase().problem}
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
        <div className="flex max-w-sm gap-3">
          <AddButton className="flex-1" />
          <HeartButtonLarge productId={product._id} title={product.title} />
        </div>
        <Problem className="mt-2 type-small font-medium text-madder" />
      </div>
    </div>
  );
}

/** On phones, the price and the button stay in reach of the thumb. */
export function PurchaseBar() {
  const { product } = usePurchase();
  return (
    <div className="sticky bottom-0 z-20 border-t border-line bg-white px-3 py-2.5 shadow-float lg:hidden">
      <Problem className="pb-2 text-center type-small font-medium text-madder empty:hidden" />
      <div className="flex items-center gap-3">
        <Price
          price={product.price}
          discountedPrice={product.discountedPrice}
          className="min-w-0 flex-1 flex-col"
        />
        <HeartButtonLarge productId={product._id} title={product.title} />
        <AddButton className="flex-1 px-4" />
      </div>
    </div>
  );
}
