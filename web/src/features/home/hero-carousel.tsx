"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/smart-image";
import { cn } from "@/lib/cn";
import { slides } from "./content";

const looks = {
  indigo: { panel: "on-dark bg-indigo text-white", button: "accent" },
  marigold: { panel: "bg-marigold text-ink", button: "primary" },
  madder: { panel: "on-dark bg-madder text-white", button: "accent" },
} as const;

/** The visitor moves the slides. They never move by themselves, so nobody loses what they are reading. */
export function HeroCarousel() {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);

  const show = (index: number) => {
    const element = track.current;
    element?.scrollTo({ left: index * element.clientWidth, behavior: "smooth" });
  };
  const control = "grid size-11 place-items-center transition-colors hover:bg-marigold";

  return (
    <section aria-roledescription="carousel" aria-label="Highlights" className="relative">
      <ul
        ref={track}
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) =>
          setCurrent(Math.round(scrollLeft / clientWidth))
        }
        className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-md"
      >
        {slides.map(({ title, text, action, look, images }, index) => (
          <li
            key={title}
            aria-label={`${index + 1} of ${slides.length}`}
            // Links on hidden slides must not take the keyboard focus.
            inert={index !== current}
            className="grid w-full shrink-0 snap-start grid-cols-2 lg:h-[26rem] lg:grid-cols-[1.25fr_1fr_1fr]"
          >
            <div
              className={cn(
                "col-span-2 flex flex-col justify-center p-6 sm:p-10 lg:col-span-1 lg:p-12",
                looks[look].panel,
              )}
            >
              <h2 className="type-h1 xl:text-[3.25rem]">{title}</h2>
              <p className="mt-3 max-w-md type-lead">{text}</p>
              <div className="mt-6">
                <Button asChild variant={looks[look].button} size="lg">
                  <Link href={action.href}>{action.label}</Link>
                </Button>
              </div>
            </div>
            {images.map(({ src, position }) => (
              <div key={src} className="relative min-h-52 bg-mist sm:min-h-80 lg:min-h-0">
                <SmartImage
                  src={src}
                  alt=""
                  preload={index === 0}
                  sizes="(min-width: 1024px) 31vw, 50vw"
                  style={{ objectPosition: position }}
                />
              </div>
            ))}
          </li>
        ))}
      </ul>
      <div className="absolute right-0 bottom-0 flex items-center rounded-tl-md bg-white">
        <button
          type="button"
          className={control}
          aria-label="Previous highlight"
          onClick={() => show((current + slides.length - 1) % slides.length)}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <span aria-live="polite" className="px-1.5 type-small font-semibold tabular-nums">
          {current + 1} / {slides.length}
        </span>
        <button
          type="button"
          className={control}
          aria-label="Next highlight"
          onClick={() => show((current + 1) % slides.length)}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
    </section>
  );
}
