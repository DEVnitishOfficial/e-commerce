import { Star } from "lucide-react";

type RatingProps = { average: number; count: number };

export function Rating({ average, count }: RatingProps) {
  if (count === 0) return null;
  return (
    <p className="flex items-center gap-1 type-small tabular-nums">
      <Star aria-hidden className="size-4 fill-marigold text-marigold" />
      <span className="font-semibold">{average.toFixed(1)}</span>
      <span className="sr-only">out of 5 stars, </span>
      <span className="text-ink-soft">
        ({count}
        <span className="sr-only"> {count === 1 ? "rating" : "ratings"}</span>)
      </span>
    </p>
  );
}
