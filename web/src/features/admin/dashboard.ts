import type { Dashboard } from "@/lib/api/types";
import { formatPrice, formatShortDay } from "../../lib/format.ts";

/** The times to choose from, as the API knows them. 91 days are 13 whole weeks. */
export const salesSpans = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 91, label: "13 weeks" },
] as const;
export type SalesSpan = (typeof salesSpans)[number];

const normalSpan: SalesSpan = salesSpans[1];

/** Reads the address. Anything unknown becomes 30 days. */
export const readSpan = (value: string | null): SalesSpan =>
  salesSpans.find(({ days }) => String(days) === value) ?? normalSpan;

export type Bar = { from: string; to: string; label: string; sales: number; orders: number };

/** One bar for each day, or for each week when there would be too many days to see. */
export function toBars(daily: Dashboard["daily"]): Bar[] {
  const size = daily.length > 31 ? 7 : 1;
  const bars: Bar[] = [];
  for (let start = 0; start < daily.length; start += size) {
    const days = daily.slice(start, start + size);
    const from = days[0]?.day ?? "";
    const to = days.at(-1)?.day ?? "";
    bars.push({
      from,
      to,
      label:
        from === to ? formatShortDay(from) : `${formatShortDay(from)} to ${formatShortDay(to)}`,
      sales: days.reduce((total, { sales }) => total + sales, 0),
      orders: days.reduce((total, { orders }) => total + orders, 0),
    });
  }
  return bars;
}

/** Round numbers from 0 to just above the highest bar, for the lines behind the bars. */
export function toTicks(highest: number): number[] {
  const rough = Math.max(highest, 1) / 4;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, size * ([1, 2, 5].find((each) => each * size >= rough) ?? 10));
  const count = Math.max(1, Math.ceil(highest / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

/** A price for the edge of a chart, such as "₹20K", "₹1.5L" or "₹2Cr". It is short when the highest one is long. */
export function shortPrice(amount: number, highest: number): string {
  const units = [
    [10_000_000, "Cr"],
    [100_000, "L"],
    [1_000, "K"],
  ] as const;
  const [size, name] = units.find(([each]) => amount >= each) ?? [1, ""];
  return highest < 10_000 ? formatPrice(amount) : `₹${Number((amount / size).toFixed(2))}${name}`;
}

export type Change = { direction: "up" | "down" | "same"; text: string };

/** How a number moved, such as "12% more". A percentage of nothing does not exist, so then it is null. */
export function changeOf(now: number, before: number): Change | null {
  if (!before) return null;
  const percent = Math.round((Math.abs(now - before) * 100) / before);
  if (!percent) return { direction: "same", text: "About the same" };
  return now > before
    ? { direction: "up", text: `${percent}% more` }
    : { direction: "down", text: `${percent}% less` };
}
