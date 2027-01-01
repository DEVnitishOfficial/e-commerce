"use client";

import { Heart } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { waitingForWishlist } from "@/lib/waiting";
import { useWishlist } from "./wishlist-provider";

type HeartButtonProps = { productId: string; title: string };

function useHeart(productId: string) {
  const { saved, isCustomer, change } = useWishlist();
  const isSaved = saved.has(productId);

  // A visitor pressed the heart, logged in and came back. Finish what they started.
  useEffect(() => {
    if (isCustomer && waitingForWishlist.take(productId)) void change({ productId, isSaved: true });
  }, [isCustomer, productId, change]);

  return { isSaved, toggle: () => void change({ productId, isSaved: !isSaved }) };
}

const HeartIcon = ({ isSaved }: { isSaved: boolean }) => (
  <Heart
    aria-hidden
    className={cn("size-5 transition-colors", isSaved && "fill-madder text-madder")}
  />
);

/** On a product's photo. What can be tapped is larger than what is seen. */
export function HeartButton({ productId, title }: HeartButtonProps) {
  const { isSaved, toggle } = useHeart(productId);
  return (
    <button
      type="button"
      aria-pressed={isSaved}
      aria-label={`Save ${title} to your wishlist`}
      onClick={toggle}
      className="group/heart absolute top-1 right-1 z-10 grid size-11 place-items-center rounded-sm"
    >
      <span className="grid size-9 place-items-center rounded-sm bg-white transition-colors group-hover/heart:bg-mist">
        <HeartIcon isSaved={isSaved} />
      </span>
    </button>
  );
}

/** Beside "Add to bag" on the product page. */
export function HeartButtonLarge({ productId, title }: HeartButtonProps) {
  const { isSaved, toggle } = useHeart(productId);
  return (
    <Button
      variant="secondary"
      aria-pressed={isSaved}
      aria-label={`Save ${title} to your wishlist`}
      onClick={toggle}
      className="size-13 px-0 enabled:hover:bg-mist enabled:hover:text-ink"
    >
      <HeartIcon isSaved={isSaved} />
    </Button>
  );
}
