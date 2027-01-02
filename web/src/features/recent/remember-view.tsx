"use client";

import { useEffect } from "react";
import { rememberView } from "./recent-list";

/** On a product page: puts the product in front of what was viewed recently. Shows nothing. */
export function RememberView({ productId }: { productId: string }) {
  // Coming back to the page counts as well.
  useEffect(() => rememberView(productId), [productId]);
  return null;
}
