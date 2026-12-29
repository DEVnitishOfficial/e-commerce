import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/smart-image";
import { routes } from "@/lib/routes";
import { photos } from "./photos";

const doors = [
  { label: "Women", src: photos.women, position: "object-[50%_40%]" },
  { label: "Men", src: photos.men, position: "object-[50%_70%]" },
];

/** Three panels, edge to edge. The two photos are also the way in to the two main sections. */
export function Hero() {
  return (
    <section className="grid grid-cols-2 lg:min-h-[min(46rem,calc(100svh-7rem))] lg:grid-cols-[1.15fr_1fr_1fr]">
      <div className="on-dark col-span-2 flex flex-col justify-end bg-indigo px-[clamp(1rem,4vw,3rem)] py-12 text-white sm:py-16 lg:col-span-1">
        <h1 className="type-display">Good cloth, cut well</h1>
        <p className="mt-5 max-w-md type-lead text-white/85">
          Coats for cold mornings, cotton for warm ones, and silk for the evenings that matter.
        </p>
        <div className="mt-8">
          <Button asChild variant="accent" size="lg">
            <Link href={routes.products({ sort: "newest" })}>Shop new arrivals</Link>
          </Button>
        </div>
      </div>
      {doors.map(({ label, src, position }) => (
        <Link
          key={label}
          href={routes.products({ category: label.toLowerCase() })}
          className="group relative min-h-72 overflow-hidden bg-mist -outline-offset-4! sm:min-h-112"
        >
          <SmartImage
            src={src}
            alt=""
            preload
            sizes="(min-width: 1024px) 32vw, 50vw"
            className={`${position} transition-transform duration-700 ease-out group-hover:scale-[1.02]`}
          />
          <span className="absolute bottom-0 left-0 flex h-13 items-center gap-3 bg-white px-5 font-semibold transition-colors group-hover:bg-marigold">
            {label}
            <ArrowRight aria-hidden className="size-4.5" />
          </span>
        </Link>
      ))}
    </section>
  );
}
