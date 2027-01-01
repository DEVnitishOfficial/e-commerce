"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { formatPrice, formatShortDay } from "@/lib/format";
import { shortPrice, toTicks, type Bar } from "./dashboard";

const ordersText = (count: number) => (count === 1 ? "1 order" : `${count} orders`);

/** The sales of each day or week. Pointing at a bar, or the arrow keys, show its numbers. */
export function SalesChart({ bars }: { bars: Bar[] }) {
  const [chosen, setActive] = useState<number>();
  const helpId = useId();
  const ticks = toTicks(Math.max(...bars.map(({ sales }) => sales)));
  const top = ticks.at(-1) ?? 1;
  const last = bars.length - 1;
  // Another time can have fewer bars. The chart stays, so the keyboard does not lose its place.
  const active = chosen === undefined ? undefined : Math.min(chosen, last);
  // About four dates fit on a phone. Counted from the end, so today always has one.
  const labelStep = Math.ceil(bars.length / 4);
  const shown = active === undefined ? undefined : bars[active];

  const onKeyDown = (event: KeyboardEvent) => {
    const from = active ?? last;
    const next = {
      ArrowLeft: Math.max(0, from - 1),
      ArrowRight: Math.min(last, from + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  };

  return (
    <div>
      <div
        role="group"
        tabIndex={0}
        aria-label="Sales chart"
        aria-describedby={helpId}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((current) => current ?? last)}
        onBlur={() => setActive(undefined)}
        onPointerLeave={({ pointerType, currentTarget }) => {
          // A finger also "leaves" when it is lifted. The number must stay then, and for the keyboard.
          if (pointerType === "mouse" && currentTarget !== document.activeElement) {
            setActive(undefined);
          }
        }}
        className="flex gap-2 pt-14"
      >
        <div aria-hidden className="relative h-56 w-12 shrink-0">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 type-caption text-ink-soft tabular-nums"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              {shortPrice(tick, top)}
            </span>
          ))}
        </div>
        <div aria-hidden className="relative min-w-0 flex-1 pb-7">
          <div className="relative h-56">
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-t border-line"
                style={{ bottom: `${(tick / top) * 100}%` }}
              />
            ))}
            <ol className="absolute inset-0 flex">
              {bars.map(({ from, sales }, index) => (
                // The whole column can be pointed at, not only the bar.
                <li
                  key={from}
                  onPointerEnter={() => setActive(index)}
                  onPointerDown={() => setActive(index)}
                  className={cn(
                    "relative flex min-w-0 flex-1 items-end justify-center px-px",
                    index === active && "bg-indigo/8",
                  )}
                >
                  <div
                    className={cn(
                      "w-full max-w-6 rounded-t-sm bg-indigo",
                      index === active && "bg-indigo-deep",
                      // So small that it would not be seen.
                      sales > 0 && "min-h-0.5",
                    )}
                    style={{ height: `${(sales / top) * 100}%` }}
                  />
                  {(last - index) % labelStep === 0 && (
                    <span
                      className={cn(
                        "absolute top-full mt-1.5 type-caption whitespace-nowrap text-ink-soft",
                        index === last && bars.length > 7 && "right-0",
                      )}
                    >
                      {formatShortDay(from)}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
          {shown && active !== undefined && (
            <div
              className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-md border border-line bg-white px-3 py-1.5 whitespace-nowrap shadow-float"
              style={{
                // Beside the left edge it grows to the right, and beside the right edge to the left.
                left: `${((active + 0.5) / bars.length) * 100}%`,
                transform: `translateX(-${((active + 0.5) / bars.length) * 100}%)`,
              }}
            >
              <p className="font-semibold">{formatPrice(shown.sales)}</p>
              <p className="type-caption text-ink-soft">
                {shown.label}, {ordersText(shown.orders)}
              </p>
            </div>
          )}
        </div>
      </div>
      <p id={helpId} className="sr-only">
        Use the left and right arrow keys to hear each bar. The same numbers are in the table below.
      </p>
      <p role="status" className="sr-only">
        {shown && `${shown.label}: ${formatPrice(shown.sales)}, ${ordersText(shown.orders)}`}
      </p>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center link-stitch">
          Show the numbers as a table
        </summary>
        <div
          className="mt-2 max-h-96 max-w-lg overflow-y-auto"
          tabIndex={0}
          role="group"
          aria-label="Table"
        >
          <table className="w-full text-left tabular-nums">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-line-strong type-small">
                <th className="py-2 font-semibold">{bars.length === 13 ? "Week" : "Day"}</th>
                <th className="py-2 text-right font-semibold">Orders</th>
                <th className="py-2 text-right font-semibold">Sales</th>
              </tr>
            </thead>
            <tbody>
              {bars.toReversed().map(({ from, label, orders, sales }) => (
                <tr key={from} className="border-b border-line">
                  <th scope="row" className="py-2 font-normal">
                    {label}
                  </th>
                  <td className="py-2 text-right">{orders}</td>
                  <td className="py-2 text-right">{formatPrice(sales)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
