"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAddToBag } from "@/features/bag/bag-panel";
import { SizePicker } from "@/features/catalog/size-picker";
import type { Product } from "@/lib/api/types";
import { useWishlist } from "./wishlist-provider";

/** Puts a saved product in the bag and takes it off the wishlist. Asks for the size when there are several. */
export function MoveToBag({ product }: { product: Product }) {
  const addToBag = useAddToBag();
  const { changeQuietly } = useWishlist();
  const [moving, setMoving] = useState(false);
  const [problem, setProblem] = useState<string>();

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(undefined), []);

  const move = async (size: string) => {
    setMoving(true);
    setProblem(undefined);
    const failed = await addToBag(product._id, size);
    setProblem(failed);
    setMoving(false);
    // It is in the bag, which is what was asked for. If this fails, it is simply in both.
    if (!failed) await changeQuietly({ productId: product._id, isSaved: false }).catch(() => null);
  };

  const label = (
    <>
      Move to bag <span className="sr-only">: {product.title}</span>
    </>
  );
  const [first, ...others] = product.sizes;
  const isSoldOut = product.quantity === 0;
  return (
    <div className="mt-3">
      {isSoldOut || !first || !others.length ? (
        <Button
          variant="secondary"
          disabled={isSoldOut}
          loading={moving}
          onClick={() => first && void move(first.name)}
          className="w-full"
        >
          {isSoldOut ? "Sold out" : label}
        </Button>
      ) : (
        <ChooseSize product={product} onChoose={move}>
          <Button variant="secondary" loading={moving} className="w-full">
            {label}
          </Button>
        </ChooseSize>
      )}
      <p role="alert" className="type-small font-medium text-madder not-empty:mt-2">
        {problem}
      </p>
    </div>
  );
}

type ChooseSizeProps = {
  product: Product;
  onChoose: (size: string) => Promise<void>;
  /** The button that opens it. */
  children: ReactNode;
};

function ChooseSize({ product, onChoose, children }: ChooseSizeProps) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<string>();
  const [isMissing, setIsMissing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const chosen = useRef<string>(undefined);

  const openChange = (next: boolean) => {
    setSize(undefined);
    setIsMissing(false);
    setOpen(next);
  };
  const confirm = () => {
    if (!size) {
      setIsMissing(true);
      return;
    }
    chosen.current = size;
    openChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={openChange}>
      <Dialog.Trigger ref={trigger} asChild>
        {children}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/50" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // First back to the button, so the next panel can also return there when it closes.
            event.preventDefault();
            trigger.current?.focus();
            if (chosen.current) void onChoose(chosen.current);
            chosen.current = undefined;
          }}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[90svh] animate-slide-up overflow-y-auto bg-white p-5 shadow-float sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-1/2 sm:animate-fade-in sm:rounded-md sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="type-h3">Choose a size</Dialog.Title>
              <p className="truncate type-small text-ink-soft">{product.title}</p>
            </div>
            <Dialog.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close" className="-mt-2 -mr-2">
                <X aria-hidden />
              </Button>
            </Dialog.Close>
          </div>
          <SizePicker
            sizes={product.sizes}
            value={size}
            onChange={(next) => {
              setSize(next);
              setIsMissing(false);
            }}
            error={isMissing ? "Choose a size first" : undefined}
          />
          <Button size="lg" onClick={confirm} className="mt-6 w-full">
            Move to bag
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
