import { SmartImage } from "@/components/ui/smart-image";
import { cn } from "@/lib/cn";

type ItemPhotoProps = { src: string | undefined; className?: string };

/** The title beside it already names the product, so the photo has no text of its own. */
export const ItemPhoto = ({ src, className }: ItemPhotoProps) => (
  <div className={cn("relative aspect-4/5 shrink-0 overflow-hidden rounded-md bg-mist", className)}>
    {src && <SmartImage src={src} alt="" sizes="112px" />}
  </div>
);
