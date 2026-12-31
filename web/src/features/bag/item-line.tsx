import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { sizeText } from "@/lib/stock";
import { ItemPhoto } from "./item-photo";

type ItemLineProps = {
  imageUrl: string | undefined;
  title: string;
  /** The product's page. */
  href?: string;
  size: string;
  quantity: number;
  /** For the whole quantity. */
  total: number;
};

/** One item where nothing can be changed any more: at checkout and in an order. */
export const ItemLine = ({ imageUrl, title, href, size, quantity, total }: ItemLineProps) => (
  <div className="flex gap-4">
    <ItemPhoto src={imageUrl} className="w-16 self-start" />
    <div className="min-w-0 flex-1">
      <p className="line-clamp-2 font-semibold wrap-anywhere">
        {href ? (
          <Link href={href} className="underline-offset-4 hover:underline">
            {title}
          </Link>
        ) : (
          title
        )}
      </p>
      <p className="type-small text-ink-soft">
        {sizeText(size)}, quantity {quantity}
      </p>
    </div>
    <p className="font-semibold tabular-nums">{formatPrice(total)}</p>
  </div>
);
