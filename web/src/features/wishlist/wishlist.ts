export type WishlistChange = { productId: string; isSaved: boolean };

/** The saved products as they will be when the waiting changes are done, so a heart answers at once. */
export function applyChanges(ids: string[], changes: WishlistChange[]): Set<string> {
  const saved = new Set(ids);
  for (const { productId, isSaved } of changes) {
    if (isSaved) saved.add(productId);
    else saved.delete(productId);
  }
  return saved;
}
