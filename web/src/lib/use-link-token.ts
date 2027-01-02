"use client";

import { useSyncExternalStore } from "react";

const subscribe = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
const read = () => new URLSearchParams(location.hash.slice(1)).get("token") ?? "";

/**
 * The secret of a link from an email, such as "/reset-password#token=...". What is behind "#" stays in the
 * browser, so it is in no log of a server. Undefined until the page runs in the browser, and "" when there is none.
 */
export const useLinkToken = () =>
  useSyncExternalStore<string | undefined>(subscribe, read, () => undefined);
