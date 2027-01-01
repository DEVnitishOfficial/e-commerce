import { site } from "./site.ts";

const money = new Intl.NumberFormat(site.locale, {
  style: "currency",
  currency: site.currency,
  maximumFractionDigits: 0,
});

export const formatPrice = (amount: number) => money.format(amount);

// Without a fixed time zone, the server and the browser could show different days.
const day = new Intl.DateTimeFormat(site.locale, { dateStyle: "long", timeZone: "Asia/Kolkata" });

const minute = new Intl.DateTimeFormat(site.locale, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/** Such as "30 Dec 2026, 6:05 pm". */
export const formatDateTime = (date: string) => minute.format(new Date(date));

const shortDay = new Intl.DateTimeFormat(site.locale, {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** A calendar day, such as "2026-12-30", as "30 Dec". */
export const formatShortDay = (date: string) => shortDay.format(new Date(date));

const time = new Intl.DateTimeFormat(site.locale, {
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/** Such as "6:05 pm". */
export const formatTime = (date: string) => time.format(new Date(date));

/** Such as "30 December 2026". */
export const formatDate = (date: string) => day.format(new Date(date));
