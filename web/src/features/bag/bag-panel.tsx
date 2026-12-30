"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { ApiError } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { sizeText } from "@/lib/stock";
import { ItemPhoto } from "./item-photo";
import { useAddItem, useBag } from "./use-bag";
import { keepWaiting } from "./waiting-item";

type Added = { productId: string; size: string };
/** Gives back a message when it did not work. */
type AddToBag = (productId: string, size: string) => Promise<string | undefined>;

const AddContext = createContext<AddToBag | null>(null);

export function useAddToBag() {
  const add = use(AddContext);
  if (!add) throw new Error("useAddToBag needs a BagPanel around it");
  return add;
}

/** Puts products in the bag, and opens a panel that shows it worked. */
export function BagPanel({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { mutateAsync } = useAddItem();
  const [added, setAdded] = useState<Added>();
  const [open, setOpen] = useState(false);
  const opener = useRef<Element | null>(null);

  // The browser's Back button changes the page behind the panel.
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, []);

  const add = useCallback<AddToBag>(
    async (productId, size) => {
      // The button is disabled while it works and loses the focus, so remember it first.
      opener.current = document.activeElement;
      try {
        await mutateAsync({ productId, size });
        setAdded({ productId, size });
        setOpen(true);
      } catch (error) {
        if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
        if (error.status !== 401) return error.message;
        keepWaiting(productId, size);
        router.push(routes.login(routes.product(productId), "bag"));
      }
    },
    [mutateAsync, router],
  );

  return (
    <AddContext value={add}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/50" />
          <Dialog.Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (opener.current instanceof HTMLElement) opener.current.focus();
            }}
            className="fixed inset-x-0 bottom-0 z-50 max-h-[90svh] animate-slide-up overflow-y-auto overscroll-contain bg-white sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:max-h-none sm:w-96 sm:animate-slide-in-end"
          >
            <div className="flex h-15 items-center justify-between border-b border-line pr-2 pl-5">
              <Dialog.Title className="flex items-center gap-2 type-h3">
                <Check aria-hidden className="size-5 text-leaf" />
                Added to your bag
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="quiet" size="icon" aria-label="Close">
                  <X aria-hidden />
                </Button>
              </Dialog.Close>
            </div>
            {added && <AddedItem added={added} close={() => setOpen(false)} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AddContext>
  );
}

function AddedItem({ added, close }: { added: Added; close: () => void }) {
  const { data: bag } = useBag();
  const item = bag?.items.find(
    ({ product, size }) => product._id === added.productId && size === added.size,
  );

  return (
    <div className="space-y-5 p-5">
      {item?.product.title !== undefined && (
        <div className="flex gap-4">
          <ItemPhoto item={item} className="w-22" />
          <div className="min-w-0 space-y-1 type-small">
            <p className="line-clamp-2 font-semibold wrap-anywhere">{item.product.title}</p>
            <p className="text-ink-soft">
              {sizeText(item.size)}
              {item.quantity > 1 && <>, {item.quantity} in your bag</>}
            </p>
            <Price price={item.product.price} discountedPrice={item.product.discountedPrice} />
          </div>
        </div>
      )}
      {bag && (
        <p className="flex justify-between border-t border-line pt-4 font-semibold tabular-nums">
          <span>
            Total ({bag.totalItems} {bag.totalItems === 1 ? "item" : "items"})
          </span>
          {formatPrice(bag.totalDiscountedPrice)}
        </p>
      )}
      <div className="grid gap-3">
        <Button asChild size="lg">
          <Link href={routes.cart} onClick={close}>
            View bag
          </Link>
        </Button>
        <Button variant="secondary" size="lg" onClick={close}>
          Keep shopping
        </Button>
      </div>
    </div>
  );
}
