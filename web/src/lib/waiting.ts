const LIFETIME_MS = 30 * 60 * 1000;

type Waiting = { productId: string; value: string; until: number };

// Storage can be switched off in the browser. The customer then has to press the button again.
const storage = (access: (session: Storage) => string | null | void) => {
  try {
    return access(sessionStorage) ?? null;
  } catch {
    return null;
  }
};

/**
 * Remembers what a visitor wanted to do with a product while they log in. It is given out once, only where
 * that product is on the page, and only for half an hour. Nothing may happen later as a surprise.
 */
const waitingFor = (key: string) => ({
  keep: (productId: string, value: string) => {
    const waiting: Waiting = { productId, value, until: Date.now() + LIFETIME_MS };
    storage((session) => session.setItem(key, JSON.stringify(waiting)));
  },
  take: (productId: string): string | null => {
    const saved = storage((session) => session.getItem(key));
    if (!saved) return null;
    try {
      const waiting = JSON.parse(saved) as Partial<Waiting> | null;
      if (waiting?.productId !== productId) return null;
      storage((session) => session.removeItem(key));
      return waiting.value && (waiting.until ?? 0) > Date.now() ? waiting.value : null;
    } catch {
      return null;
    }
  },
});

/** The value is the chosen size. */
export const waitingForBag = waitingFor("add-after-login");
export const waitingForWishlist = waitingFor("save-after-login");
