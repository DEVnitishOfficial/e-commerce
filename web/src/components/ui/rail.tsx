"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type RailProps = { label: string; children: ReactNode; className?: string };

/** One row that scrolls sideways. Fingers can swipe it, and a mouse gets two arrow buttons. */
export function Rail({ label, children, className }: RailProps) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const update = () =>
      setEdges({
        start: element.scrollLeft < 8,
        end: element.scrollLeft + element.clientWidth > element.scrollWidth - 8,
      });
    update();
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const move = (direction: 1 | -1) => {
    const element = list.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.85 });
  };

  const arrow =
    "absolute top-[38%] z-10 grid h-20 w-11 -translate-y-1/2 place-items-center bg-white text-ink shadow-float transition-opacity hover:bg-marigold disabled:pointer-events-none disabled:opacity-0 max-md:pointer-coarse:hidden";

  return (
    <div className="relative">
      <ul
        ref={list}
        tabIndex={0}
        aria-label={label}
        className={cn(
          "scrollbar-none flex snap-x snap-proximity gap-3 overflow-x-auto scroll-smooth lg:gap-4",
          className,
        )}
      >
        {children}
      </ul>
      <button
        type="button"
        className={cn(arrow, "left-0 rounded-r-md")}
        onClick={() => move(-1)}
        disabled={edges.start}
        aria-label={`${label}: back`}
      >
        <ChevronLeft aria-hidden />
      </button>
      <button
        type="button"
        className={cn(arrow, "right-0 rounded-l-md")}
        onClick={() => move(1)}
        disabled={edges.end}
        aria-label={`${label}: more`}
      >
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}
