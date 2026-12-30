const KEY = "add-after-login";
const LIFETIME_MS = 30 * 60 * 1000;

type Waiting = { productId: string; size: string; until: number };

// Storage can be switched off in the browser. The customer then has to press the button again.
const storage = (access: (session: Storage) => string | null | void) => {
  try {
    return access(sessionStorage) ?? null;
  } catch {
    return null;
  }
};

/** Remembers what a visitor wanted to add, while they log in. */
export const keepWaiting = (productId: string, size: string) => {
  const waiting: Waiting = { productId, size, until: Date.now() + LIFETIME_MS };
  storage((session) => session.setItem(KEY, JSON.stringify(waiting)));
};

/**
 * The size that was waiting for this product. It is given out once, only on that product's page and only for
 * half an hour. Something must never land in the bag as a surprise.
 */
export function takeWaiting(productId: string): string | null {
  const saved = storage((session) => session.getItem(KEY));
  if (!saved) return null;
  try {
    const waiting = JSON.parse(saved) as Partial<Waiting> | null;
    if (waiting?.productId !== productId) return null;
    storage((session) => session.removeItem(KEY));
    return waiting.size && (waiting.until ?? 0) > Date.now() ? waiting.size : null;
  } catch {
    return null;
  }
}
