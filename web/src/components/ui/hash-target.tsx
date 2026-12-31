"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

const nothingToWatch = () => () => {};

/**
 * Makes links such as "/products/1#reviews" arrive. Put it inside the element that has the id.
 *
 * - Next.js looks for the place as soon as the page opens, which is too early when that part is still
 *   loading. So this scrolls there when the part appears.
 * - Next.js keeps earlier pages hidden in memory. Their places give up the id, or a link could lead to
 *   a hidden one.
 */
export function HashTarget({ id }: { id: string }) {
  const isClient = useSyncExternalStore(
    nothingToWatch,
    () => true,
    () => false,
  );
  // False when the page came from the server. The browser finds the place itself then, and keeps the
  // customer's own place after a reload.
  const [cameByLink] = useState(isClient);
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const target = marker.current?.parentElement;
    if (!target) return;
    target.id = id;
    if (cameByLink && location.hash === `#${id}`) {
      target.scrollIntoView();
      // The hash has done its work. If it stayed, going back to this page later would scroll here
      // again, and not to where the customer was.
      history.replaceState(null, "", location.pathname + location.search);
    }
    return () => target.removeAttribute("id");
  }, [cameByLink, id]);

  return <span ref={marker} hidden />;
}
