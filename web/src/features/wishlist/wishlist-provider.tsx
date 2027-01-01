"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/features/account/user";
import { ApiError, errorMessage } from "@/lib/api/client";
import { routes } from "@/lib/routes";
import { waitingForWishlist } from "@/lib/waiting";
import { useChangeWishlist, useSavedIds } from "./use-wishlist";
import type { WishlistChange } from "./wishlist";

type Wishlist = {
  saved: Set<string>;
  /** False while "saved" is still being loaded, or could not be. */
  isKnown: boolean;
  isCustomer: boolean;
  /** Saves or removes a product and says so. Visitors log in first. Never fails. */
  change: (change: WishlistChange) => Promise<void>;
  /** The same without a word, for a page that says it in its own way. Fails when it did not work. */
  changeQuietly: (change: WishlistChange) => Promise<unknown>;
};
type Notice = { text: string; isProblem?: boolean; undo?: WishlistChange; withLink?: boolean };

const WishlistContext = createContext<Wishlist | null>(null);

export function useWishlist() {
  const wishlist = use(WishlistContext);
  if (!wishlist) throw new Error("useWishlist needs a WishlistProvider around it");
  return wishlist;
}

/** Knows the saved products for all hearts on a page, and shows a short notice after each change. */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const isCustomer = Boolean(useUser().data);
  const { saved, isKnown } = useSavedIds();
  const changeQuietly = useChangeWishlist();
  const [notice, setNotice] = useState<Notice>();
  const close = useCallback(() => setNotice(undefined), []);

  const change = useCallback(
    async ({ productId, isSaved }: WishlistChange) => {
      setNotice(undefined);
      try {
        await changeQuietly({ productId, isSaved });
        setNotice(
          isSaved
            ? {
                text: "Saved to your wishlist",
                withLink: window.location.pathname !== routes.wishlist(),
              }
            : { text: "Removed from your wishlist", undo: { productId, isSaved: true } },
        );
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) {
          setNotice({ text: errorMessage(error), isProblem: true });
          return;
        }
        if (isSaved) waitingForWishlist.keep(productId, "save");
        const { pathname, search } = window.location;
        router.push(routes.login(pathname + search, "wishlist"));
      }
    },
    [changeQuietly, router],
  );

  const wishlist = useMemo(
    () => ({ saved, isKnown, isCustomer, change, changeQuietly }),
    [saved, isKnown, isCustomer, change, changeQuietly],
  );
  return (
    <WishlistContext value={wishlist}>
      {children}
      {/* Always there, because screen readers only read out what changes inside. */}
      <div role="status">
        {notice && <NoticeBar notice={notice} close={close} onUndo={change} />}
      </div>
    </WishlistContext>
  );
}

const SHOWN_MS = 6000;

type NoticeBarProps = {
  notice: Notice;
  close: () => void;
  onUndo: (change: WishlistChange) => Promise<void>;
};

/** Goes away by itself, but never while someone points at it or is about to press something in it. */
function NoticeBar({ notice, close, onUndo }: NoticeBarProps) {
  const { text, isProblem, undo, withLink } = notice;
  const [isPointedAt, setIsPointedAt] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const stays = isPointedAt || hasFocus || isProblem;

  useEffect(() => {
    if (stays) return;
    const timer = setTimeout(close, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [stays, close, notice]);

  return (
    <div
      onMouseEnter={() => setIsPointedAt(true)}
      onMouseLeave={() => setIsPointedAt(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={() => setHasFocus(false)}
      className="on-dark fixed inset-x-3 bottom-22 z-30 mx-auto flex max-w-md animate-fade-in items-center gap-1 rounded-md bg-ink py-1 pr-1 pl-4 text-white shadow-float lg:bottom-6"
    >
      <p className="min-w-0 flex-1 py-2 type-small font-medium">{text}</p>
      {withLink && (
        <Button asChild variant="quiet" className="px-3 text-marigold [a&]:hover:bg-white/12">
          <Link href={routes.wishlist()} onClick={close}>
            View wishlist
          </Link>
        </Button>
      )}
      {undo && (
        <Button
          variant="quiet"
          onClick={() => void onUndo(undo)}
          className="px-3 text-marigold enabled:hover:bg-white/12"
        >
          Undo
        </Button>
      )}
      <Button
        variant="quiet"
        size="icon"
        aria-label="Close"
        onClick={close}
        className="text-white enabled:hover:bg-white/12"
      >
        <X aria-hidden />
      </Button>
    </div>
  );
}
