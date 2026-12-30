import { SmartImage } from "@/components/ui/smart-image";
import { cn } from "@/lib/cn";
import type { BagItem } from "./bag";

/** The title beside it already names the product, so the photo has no text of its own. */
export const ItemPhoto = ({ item, className }: { item: BagItem; className?: string }) => (
  <div className={cn("relative aspect-4/5 shrink-0 overflow-hidden rounded-md bg-mist", className)}>
    {item.product.title !== undefined && (
      <SmartImage src={item.product.imageUrl} alt="" sizes="112px" />
    )}
  </div>
);
