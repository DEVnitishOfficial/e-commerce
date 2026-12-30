"use client";

import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { Dialog } from "radix-ui";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/smart-image";
import { cn } from "@/lib/cn";

const PAGE_SIZES = "(min-width: 1440px) 620px, (min-width: 1024px) 45vw, 100vw";

/** The product's photos: swipe them, pick a small one, or press one to see it large. */
export function Gallery({ title, photos }: { title: string; photos: string[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const several = photos.length > 1;
  const name = (index: number) =>
    several ? `${title}, photo ${index + 1} of ${photos.length}` : title;

  const show = (index: number) => {
    const element = track.current;
    element?.scrollTo({ left: index * element.clientWidth });
  };

  return (
    <section aria-label="Photos" className="flex flex-col gap-3 lg:flex-row-reverse lg:gap-4">
      <div className="relative min-w-0 flex-1">
        <ul
          ref={track}
          onScroll={({ currentTarget: { scrollLeft, clientWidth } }) =>
            setCurrent(Math.round(scrollLeft / clientWidth))
          }
          className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-md bg-mist"
        >
          {photos.map((photo, index) => (
            <li key={photo} inert={index !== current} className="w-full shrink-0 snap-start">
              <LargePhoto photos={photos} start={index} name={name}>
                <SmartImage
                  src={photo}
                  alt={name(index)}
                  preload={index === 0}
                  sizes={PAGE_SIZES}
                />
              </LargePhoto>
            </li>
          ))}
        </ul>
        <span
          aria-hidden
          className="pointer-events-none absolute right-3 bottom-3 grid size-11 place-items-center rounded-sm bg-white"
        >
          <ZoomIn className="size-5" />
        </span>
      </div>

      {several && (
        <ul className="flex gap-2 lg:w-18 lg:flex-col">
          {photos.map((photo, index) => (
            <li key={photo}>
              <button
                type="button"
                onClick={() => show(index)}
                aria-label={`Show photo ${index + 1} of ${photos.length}`}
                aria-current={index === current}
                className={cn(
                  "relative block aspect-4/5 w-16 overflow-hidden rounded-sm border-2 transition-colors lg:w-18",
                  index === current
                    ? "border-indigo"
                    : "border-transparent hover:border-line-strong",
                )}
              >
                <SmartImage src={photo} alt="" sizes="72px" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type LargePhotoProps = {
  photos: string[];
  start: number;
  name: (index: number) => string;
  children: React.ReactNode;
};

function LargePhoto({ photos, start, name, children }: LargePhotoProps) {
  const [index, setIndex] = useState(start);
  const photo = photos[index];
  const move = (step: number) => setIndex((index + step + photos.length) % photos.length);

  return (
    <Dialog.Root onOpenChange={() => setIndex(start)}>
      <Dialog.Trigger
        aria-label={`${name(start)}. Show it large`}
        className="relative block aspect-4/5 w-full cursor-zoom-in -outline-offset-4!"
      >
        {children}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") move(1);
            if (event.key === "ArrowLeft") move(-1);
          }}
          className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-white"
        >
          <div className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-line pr-2 pl-5">
            <Dialog.Title aria-live="polite" className="truncate type-small font-semibold">
              {name(index)}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close large photo">
                <X aria-hidden />
              </Button>
            </Dialog.Close>
          </div>
          <div className="relative m-2 min-h-0 flex-1">
            {photo && (
              <div key={photo}>
                {/* The photo from the page is there at once. The sharp one covers it when it is ready. */}
                <SmartImage src={photo} alt="" sizes={PAGE_SIZES} className="object-contain" />
                <SmartImage src={photo} alt="" sizes="100vw" className="object-contain" />
              </div>
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex shrink-0 items-center justify-center gap-3 p-3">
              <Button variant="secondary" onClick={() => move(-1)}>
                <ChevronLeft aria-hidden />
                Previous
              </Button>
              <Button variant="secondary" onClick={() => move(1)}>
                Next
                <ChevronRight aria-hidden />
              </Button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
