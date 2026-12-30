"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { headerAction } from "@/components/layout/header";
import { routes } from "@/lib/routes";
import { countItems } from "./bag";
import { useBag } from "./use-bag";

/** The bag in the header, with the number of items in it. */
export function BagLink() {
  const count = countItems(useBag().data);
  return (
    <Link href={routes.cart} className={headerAction}>
      <span className="relative">
        <ShoppingBag aria-hidden className="size-5.5" />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-2 -right-2.5 grid h-4.5 min-w-4.5 place-items-center rounded-sm bg-marigold px-1 type-caption leading-none! font-bold text-ink tabular-nums"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      <span className="max-md:sr-only md:ml-2">Bag</span>
      {count > 0 && <span className="sr-only">, {count === 1 ? "1 item" : `${count} items`}</span>}
    </Link>
  );
}
