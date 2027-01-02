import { storedList } from "../../lib/stored-list.ts";

/*
 * The products that were looked at in this browser, the last one first. Only their ids are kept, and only
 * here: the API never learns who looked at what. Logging out empties the list.
 */

// One row of 12, and the product that is open right now.
const MAX_ITEMS = 13;

export const parseRecent = (text: string | null): string[] => {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(list)) return [];
    const ids = list.filter((id) => typeof id === "string" && /^[0-9a-f]{24}$/.test(id));
    return [...new Set<string>(ids)].slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
};

/** Puts ids in front. One that was there already moves, so nothing is in the list twice. */
const join = (first: string[], rest: string[]) =>
  [...new Set([...first, ...rest])].slice(0, MAX_ITEMS);

const list = storedList("recently-viewed", parseRecent);

export const recentIds = list.read;
export const useRecentIds = list.useItems;
export const rememberView = (id: string) => list.change((ids) => join([id], ids));
export const forgetViews = () => list.change(() => []);
/** Undoes forgetting. What was looked at in the meantime stays in front. */
export const restoreViews = (ids: string[]) => list.change((now) => join(now, ids));
