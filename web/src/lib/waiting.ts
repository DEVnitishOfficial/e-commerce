const LIFETIME_MS = 30 * 60 * 1000;
const KEY = "save-after-login";

type Waiting = { productId: string; until: number };

// Storage can be switched off in the browser. The customer then has to press the button again.
const storage = (access: (session: Storage) => string | null | void) => {
  try {
    return access(sessionStorage) ?? null;
  } catch {
    return null;
  }
};

/** Remembers which product a visitor wanted on their wishlist while they log in. */
export const keepWaiting = (productId: string) => {
  const waiting: Waiting = { productId, until: Date.now() + LIFETIME_MS };
  storage((session) => session.setItem(KEY, JSON.stringify(waiting)));
};

/**
 * True once, only where that product is on the page, and only for half an hour. Nothing may happen later
 * as a surprise.
 */
export const takeWaiting = (productId: string): boolean => {
  const saved = storage((session) => session.getItem(KEY));
  if (!saved) return false;
  try {
    const waiting = JSON.parse(saved) as Partial<Waiting> | null;
    if (waiting?.productId !== productId) return false;
    storage((session) => session.removeItem(KEY));
    return (waiting.until ?? 0) > Date.now();
  } catch {
    return false;
  }
};
