import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { ApiError } from "./client.ts";
import {
  cookieApi,
  currentLogin,
  endSession,
  forgetSession,
  forgetToken,
  mayBeSignedIn,
  onSessionEnd,
  sessionApi,
  startSession,
} from "./session.ts";

const saved = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  },
});

type Call = { path: string; token: string | null; cookie: boolean };
let calls: Call[];

/** Answers each request with a status, or throws when the status is 0. */
const server = (answer: (call: Call, count: number) => { status: number; data?: unknown }) => {
  calls = [];
  mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    const call = {
      path: url.pathname,
      token: new Headers(init.headers).get("authorization")?.replace("Bearer ", "") ?? null,
      cookie: init.credentials === "include",
    };
    calls.push(call);
    const { status, data } = answer(call, calls.filter(({ path }) => path === call.path).length);
    if (status === 0) throw new TypeError("fetch failed");
    return Response.json({ success: status < 400, message: "m", data }, { status });
  });
};
const paths = () => calls.map(({ path }) => path);
const refreshed = { status: 200, data: { jwt: "new" } };

beforeEach(() => {
  mock.restoreAll();
  mock.timers.reset();
  forgetSession();
});

test("a visitor without a login causes no request at all", async () => {
  server(() => ({ status: 200 }));
  await assert.rejects(sessionApi("/user/profile"), { status: 401 });
  assert.deepEqual(calls, []);
});

test("sends the token, and the cookie only where it is needed", async () => {
  server(({ path }) => (path === "/auth/refresh" ? refreshed : { status: 200, data: "me" }));
  startSession("old");
  assert.equal(await sessionApi("/user/profile"), "me");
  assert.deepEqual(calls, [{ path: "/user/profile", token: "old", cookie: false }]);

  forgetToken();
  assert.equal(mayBeSignedIn(), true, "a reload keeps the login");
  await sessionApi("/user/profile");
  assert.deepEqual(calls.slice(1), [
    { path: "/auth/refresh", token: null, cookie: true },
    { path: "/user/profile", token: "new", cookie: false },
  ]);
});

test("many requests at once share one refresh", async () => {
  server(({ path }) => (path === "/auth/refresh" ? refreshed : { status: 200 }));
  startSession("old");
  forgetToken();
  await Promise.all([sessionApi("/a"), sessionApi("/b"), sessionApi("/c")]);
  assert.equal(paths().filter((path) => path === "/auth/refresh").length, 1);
});

test("renews an old token before using it", async () => {
  mock.timers.enable({ apis: ["Date"] });
  server(({ path }) => (path === "/auth/refresh" ? refreshed : { status: 200 }));
  startSession("old");
  mock.timers.tick(15 * 60 * 1000);
  await sessionApi("/a");
  assert.deepEqual(paths(), ["/auth/refresh", "/a"]);
});

test("a refused token is renewed once, and never in a loop", async () => {
  server(({ path, token }) => {
    if (path === "/auth/refresh") return refreshed;
    return token === "new" && path === "/ok" ? { status: 200, data: 1 } : { status: 401 };
  });
  startSession("old");
  assert.equal(await sessionApi("/ok"), 1);
  startSession("old");
  await assert.rejects(sessionApi("/never"), { status: 401 });
  assert.equal(paths().filter((path) => path === "/never").length, 2);
});

test("an ended login is forgotten, and the page is told", async () => {
  server(() => ({ status: 401 }));
  startSession("old");
  forgetToken();
  let ended = 0;
  const stop = onSessionEnd(() => ended++);
  await assert.rejects(sessionApi("/a"), { status: 401 });
  stop();
  assert.equal(ended, 1);
  assert.equal(mayBeSignedIn(), false);
});

test("logging out waits for a refresh, and needs the server to agree", async () => {
  server(({ path }) => (path === "/auth/refresh" ? refreshed : { status: 200 }));
  startSession("old");
  forgetToken();
  const request = sessionApi("/a").catch(() => null);
  await endSession();
  await request;
  assert.equal(mayBeSignedIn(), false);
  assert.ok(paths().indexOf("/auth/refresh") < paths().indexOf("/auth/logout"));

  server(() => ({ status: 0 }));
  startSession("old");
  await assert.rejects(endSession(), { status: 0 });
  assert.equal(mayBeSignedIn(), true);
});

test("a lost connection or a broken API does not log anyone out", async () => {
  for (const status of [0, 500, 429]) {
    server(() => ({ status }));
    startSession("old");
    forgetToken();
    await assert.rejects(
      sessionApi("/a"),
      (error) => error instanceof ApiError && error.status === status,
    );
    assert.equal(mayBeSignedIn(), true, String(status));
  }
});

/** A server whose answer to one path waits until "answer" is called. */
const slowServer = (slowPath: string, status = 200) => {
  let answer = () => {};
  const wait = new Promise<void>((done) => (answer = done));
  calls = [];
  mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    const token = new Headers(init.headers).get("authorization")?.replace("Bearer ", "") ?? null;
    const isFirst = !paths().includes(url.pathname);
    calls.push({ path: url.pathname, token, cookie: init.credentials === "include" });
    const slow = url.pathname === slowPath && isFirst;
    if (slow) await wait;
    const code = slow ? status : 200;
    return Response.json(
      { success: code < 400, message: "m", data: { jwt: "new" } },
      { status: code },
    );
  });
  return answer;
};
const settle = () => new Promise((done) => setTimeout(done, 5));

// Without browser locks, and with a simple stand-in for them.
for (const locks of [false, true]) {
  test(`requests that change the login take turns, ${locks ? "with" : "without"} locks`, async (t) => {
    let last: Promise<unknown> = Promise.resolve();
    const request = (_: string, work: () => Promise<unknown>) => (last = last.then(work, work));
    const before = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    t.after(() => before && Object.defineProperty(globalThis, "navigator", before));
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: locks ? { locks: { request } } : {},
    });

    const answer = slowServer("/auth/refresh", 401);
    startSession("old");
    forgetToken();
    const old = sessionApi("/a").catch(() => null);
    const login = cookieApi("/auth/login", { method: "POST" }).then(() => startSession("mine"));
    await settle();
    assert.deepEqual(paths(), ["/auth/refresh"], "the login waits");
    answer();
    await Promise.all([old, login]);
    assert.equal(mayBeSignedIn(), true, "the old refusal does not end the new login");
    await sessionApi("/b");
    assert.equal(calls.at(-1)?.token, "mine");
  });
}

test("a request is never repeated as another customer", async () => {
  const answer = slowServer("/user/profile", 401);
  startSession("customer A");
  const save = sessionApi("/user/profile", { method: "PATCH", body: { firstName: "A" } });
  await settle();
  startSession("customer B");
  answer();
  await assert.rejects(save, { status: 0 });
  assert.deepEqual(
    calls.map(({ token }) => token),
    ["customer A"],
  );
});

test("an answer that arrives after logging out is dropped", async () => {
  const answer = slowServer("/user/profile");
  startSession("old");
  const save = sessionApi("/user/profile", { method: "PATCH", body: {} });
  await settle();
  await endSession();
  answer();
  await assert.rejects(save, { status: 0 });
});

test("a request that waited is not sent for the next customer", async () => {
  server(() => ({ status: 200, data: "saved" }));
  startSession("customer A");
  const forLogin = currentLogin();
  assert.equal(await sessionApi("/api/cart/add", { forLogin }), "saved");
  startSession("customer B");
  await assert.rejects(sessionApi("/api/cart/add", { forLogin }), { status: 0 });
  assert.equal(calls.length, 1);
});
