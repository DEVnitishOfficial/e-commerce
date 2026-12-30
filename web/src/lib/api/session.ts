import { api, ApiError, type ApiOptions } from "./client.ts";

/*
 * The customer's login in the browser.
 *
 * The access token lasts 15 minutes and is kept in memory only, so a script on the page cannot find it
 * in storage. The refresh token is in a cookie that scripts cannot read at all. After a reload, the
 * cookie gets a new access token.
 */

// The API's tokens last 15 minutes. A minute less, so one never expires on its way to the API.
const TOKEN_LIFETIME_MS = 14 * 60 * 1000;
const RETRY_AFTER_MS = 300;

/** Says only that this browser has a login. Without it, every visitor would cause a failed request. */
export const SIGNED_IN_KEY = "signed-in";

let token: { value: string; until: number } | undefined;
let refreshing: Promise<string | null> | undefined;
const listeners = new Set<() => void>();

// Storage can be switched off in the browser. The shop still works then, until the page is reloaded.
const storage = (access: (local: Storage) => string | null | void) => {
  try {
    return access(localStorage) ?? null;
  } catch {
    return null;
  }
};

export const mayBeSignedIn = () =>
  token !== undefined || storage((local) => local.getItem(SIGNED_IN_KEY)) !== null;

const saveToken = (value: string) => {
  token = { value, until: Date.now() + TOKEN_LIFETIME_MS };
};

export function startSession(value: string) {
  saveToken(value);
  storage((local) => local.setItem(SIGNED_IN_KEY, "1"));
}

export function forgetSession() {
  token = undefined;
  storage((local) => local.removeItem(SIGNED_IN_KEY));
  for (const listener of listeners) listener();
}

/** Ends the login on the server as well. Fails without a connection, because the cookie would stay valid. */
export async function endSession() {
  // A refresh that finishes after logging out would bring the login back.
  await refreshing?.catch(() => null);
  await oneTabAtATime(() => api("/auth/logout", { method: "POST", withCookie: true }));
  forgetSession();
}

/** Drops the token, so the next request asks for a new one. For when another tab changed the login. */
export const forgetToken = () => {
  token = undefined;
};

/** Called when the login has ended, for example because it was too old. */
export function onSessionEnd(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// Each refresh token works once, so two tabs must not use the same one at the same time.
const oneTabAtATime = async <T>(work: () => Promise<T>): Promise<T> =>
  typeof navigator !== "undefined" && navigator.locks
    ? await navigator.locks.request("refresh-login", work)
    : work();

const requestToken = async () => {
  const refresh = () => api<{ jwt: string }>("/auth/refresh", { method: "POST", withCookie: true });
  try {
    return await refresh();
  } catch (error) {
    // Another tab was faster. Its new cookie works for this tab as well.
    if (!(error instanceof ApiError) || error.status !== 409) throw error;
    await new Promise((done) => setTimeout(done, RETRY_AFTER_MS));
    return refresh();
  }
};

/** A new access token, or null when the customer must log in again. */
function refreshToken(): Promise<string | null> {
  // Several requests can need a new token at once. They all wait for the same one.
  refreshing ??= oneTabAtATime(requestToken)
    .then(({ jwt }) => {
      saveToken(jwt);
      return jwt;
    })
    .catch((error: unknown) => {
      // Only a clear "no" ends the login. A lost connection must not log anyone out.
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      forgetSession();
      return null;
    })
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

const currentToken = async () => {
  if (token && Date.now() < token.until) return token.value;
  return mayBeSignedIn() ? refreshToken() : null;
};

/** Calls the API as the logged-in customer, and renews the login when needed. */
export async function sessionApi<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const first = await currentToken();
  if (!first) throw new ApiError(401, "Please log in");
  try {
    return await api<T>(path, { ...options, token: first });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    // The token was refused, for example after a password change on another device. Try once more.
    const second = await refreshToken();
    if (!second) throw error;
    return api<T>(path, { ...options, token: second });
  }
}
