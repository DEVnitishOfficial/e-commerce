import Link from "next/link";
import { ItemPhoto } from "@/features/bag/item-photo";
import type { Return } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { sizeText } from "@/lib/stock";

/** What goes back and, for a replacement, what comes instead. */
export const ReturnItems = ({ items }: { items: Return["items"] }) => (
  <ul className="space-y-4">
    {items.map(({ item, product, imageUrl, title, size, quantity, newSize }) => (
      <li key={item} className="flex gap-4">
        <ItemPhoto src={imageUrl} className="w-14 self-start" />
        <div className="min-w-0">
          <Link
            href={routes.product(product)}
            className="line-clamp-2 font-semibold wrap-anywhere underline-offset-4 hover:underline"
          >
            {title}
          </Link>
          <p className="type-small text-ink-soft">
            {sizeText(size)}, quantity {quantity}
          </p>
          {newSize && (
            <p className="type-small font-medium">
              {newSize === size ? "The same again" : `New: ${sizeText(newSize)}`}
            </p>
          )}
        </div>
      </li>
    ))}
  </ul>
);
