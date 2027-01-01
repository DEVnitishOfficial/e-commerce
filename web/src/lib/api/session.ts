import { api, ApiError, type ApiOptions, type RequestOptions } from "./client.ts";

/*
 * The customer's login in the browser.
 *
 * The access token lasts 15 minutes and is kept in memory only, so a script on the page cannot find it
 * in storage. The refresh token is in a cookie that scripts cannot read at all. After a reload, the
 * cookie gets a new access token.
 */

// The API's tokens last 15 minutes. A minute less, so one never expires on its way to the API.
const TOKEN_LIFETIME_MS = 14 * 60 * 1000;

/** Says only that this browser has a login. Without it, every visitor would cause a failed request. */
export const SIGNED_IN_KEY = "signed-in";

let token: { value: string; until: number } | undefined;
let refreshing: Promise<string | null> | undefined;
let queue: Promise<unknown> = Promise.resolve();
// Goes up whenever someone logs in or out, here or in another tab. Renewing the same login does not count.
let login = 0;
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
  login++;
  saveToken(value);
  // Other tabs only hear about a value that is different, so every login needs its own.
  storage((local) => local.setItem(SIGNED_IN_KEY, String(Date.now())));
}

export function forgetSession() {
  login++;
  token = undefined;
  storage((local) => local.removeItem(SIGNED_IN_KEY));
  for (const listener of listeners) listener();
}

/** Ends the login on the server as well. Fails without a connection, because the cookie would stay valid. */
export async function endSession() {
  await cookieApi("/auth/logout", { method: "POST" });
  forgetSession();
}

/** Drops the token, so the next request asks for a new one. For when another tab changed the login. */
export const forgetToken = () => {
  login++;
  token = undefined;
};

/** Called when the login has ended, for example because it was too old. */
export function onSessionEnd(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// The browser keeps the cookie of whichever answer arrives last, and each refresh token works only once.
// So requests that change the login take turns: across all tabs, or within this tab in older browsers.
const inTurn = async <T>(work: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return await navigator.locks.request("refresh-login", work);
  }
  const turn = queue.then(work, work);
  queue = turn;
  return turn;
};

/** Marks the login of this moment, for a request that is sent later. See "forLogin" in sessionApi. */
export const currentLogin = () => login;

/** For requests that change the login cookie, such as logging in. */
export const cookieApi = <T>(path: string, options: RequestOptions): Promise<T> =>
  inTurn(() => api<T>(path, { ...options, withCookie: true }));

/** Fails when someone logged in or out since "before", which comes from currentLogin. */
export const checkSameLogin = (before: number) => {
  if (before !== login) {
    throw new ApiError(0, "Your login changed in the meantime. Please try again.");
  }
};

const requestToken = () =>
  api<{ jwt: string }>("/auth/refresh", { method: "POST", withCookie: true });

/** A new access token, or null when the customer must log in again. */
function refreshToken(): Promise<string | null> {
  // Several requests can need a new token at once. They all wait for the same one.
  const before = login;
  refreshing ??= inTurn(requestToken)
    .then(({ jwt }) => {
      checkSameLogin(before);
      saveToken(jwt);
      return jwt;
    })
    .catch((error: unknown) => {
      // Only a clear "no" ends the login. A lost connection must not log anyone out.
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      checkSameLogin(before);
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

/** The access token, for a server action of this website that has to ask the API who is calling. */
export const accessToken = currentToken;

/**
 * Calls the API as the logged-in customer, and renews the login when needed. An answer counts only for the
 * login that asked for it. Otherwise one customer's data could reach the next one at this computer.
 * "forLogin" is for requests that waited in a queue: they are not sent when the login has changed.
 */
export async function sessionApi<T>(
  path: string,
  { forLogin: before = login, ...options }: ApiOptions & { forLogin?: number } = {},
): Promise<T> {
  checkSameLogin(before);
  const send = async (token: string) => {
    checkSameLogin(before);
    const call = options.withCookie ? cookieApi<T> : api<T>;
    const data = await call(path, { ...options, token });
    checkSameLogin(before);
    return data;
  };

  const first = await currentToken();
  if (!first) throw new ApiError(401, "Please log in");
  try {
    return await send(first);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    // The token was refused, for example after a password change on another device. Try once more.
    checkSameLogin(before);
    const second = await refreshToken();
    if (!second) throw error;
    return send(second);
  }
}
