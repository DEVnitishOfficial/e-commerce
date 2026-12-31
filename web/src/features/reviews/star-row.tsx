import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

/** Five stars, filled up to the rating. Part of a star is filled too, for an average. */
export function StarRow({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span className="sr-only">{rating} out of 5 stars</span>
      <Stars className="fill-line text-line" />
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 flex overflow-hidden"
        style={{ width: `${(rating / 5) * 100}%` }}
      >
        <Stars className="fill-marigold text-marigold" />
      </span>
    </span>
  );
}

const Stars = ({ className }: { className: string }) => (
  <span aria-hidden className="flex">
    {[1, 2, 3, 4, 5].map((star) => (
      <Star key={star} className={cn("size-4 shrink-0", className)} />
    ))}
  </span>
);
