import { useSyncExternalStore } from "react";

/**
 * A list that this browser remembers, also after closing it. All open tabs show the same list. "parse" gets
 * whatever is in the storage and must never throw, because anyone can change what is in there.
 */
export function storedList<Item>(storageKey: string, parse: (text: string | null) => Item[]) {
  const nothing: Item[] = [];
  const listeners = new Set<() => void>();
  let known: { text: string | null; items: Item[] } = { text: null, items: nothing };
  // Storage can be switched off in the browser. The list then lasts until the page is reloaded.
  let isMemoryOnly = false;

  /** The list of this moment, also when another tab has just changed it. */
  const read = () => {
    if (isMemoryOnly) return known.items;
    try {
      const text = localStorage.getItem(storageKey);
      // The same list must stay the same object, or React would draw forever.
      if (text !== known.text) known = { text, items: parse(text) };
    } catch {
      isMemoryOnly = true;
    }
    return known.items;
  };

  const change = (update: (items: Item[]) => Item[]) => {
    const items = update(read());
    const text = items.length ? JSON.stringify(items) : null;
    known = { text, items };
    try {
      if (text === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, text);
    } catch {
      isMemoryOnly = true;
    }
    for (const listener of listeners) listener();
  };

  /** Called when another tab changed the list. */
  const onOtherTabChange = (listener: () => void) => {
    const follow = ({ key }: StorageEvent) => {
      // "key" is null when all storage was cleared.
      if (key === storageKey || key === null) listener();
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const stopFollowing = onOtherTabChange(listener);
    return () => {
      listeners.delete(listener);
      stopFollowing();
    };
  };

  const useItems = () => useSyncExternalStore(subscribe, read, () => nothing);
  return { read, change, onOtherTabChange, useItems };
}
