import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { api, ApiError } from "./client.ts";

afterEach(() => mock.restoreAll());

const answer = (status: number, body: string) =>
  mock.method(globalThis, "fetch", async () => new Response(body, { status }));

test("returns only the data, and leaves out empty filters", async () => {
  const fetchMock = answer(200, '{"success":true,"message":"ok","data":[1]}');
  assert.deepEqual(
    await api("/api/products", { query: { sort: "newest", color: undefined } }),
    [1],
  );
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";
  assert.equal(
    String(fetchMock.mock.calls[0]?.arguments[0]),
    new URL("/api/products?sort=newest", base).href,
  );
});

test("keeps the status and field messages of a refused request", async () => {
  answer(
    400,
    '{"success":false,"message":"Validation failed","errors":[{"field":"email","message":"is required"}]}',
  );
  await assert.rejects(api("/auth/login", { method: "POST", body: {} }), (error: ApiError) => {
    assert.equal(error.status, 400);
    assert.deepEqual(error.fields, [{ field: "email", message: "is required" }]);
    return true;
  });
});

test("an answer that is not JSON becomes an ApiError", async () => {
  answer(502, "<html>Bad gateway</html>");
  await assert.rejects(api("/"), { name: "ApiError", status: 502 });
});

test("an unreachable API has status 0", async () => {
  mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed");
  });
  await assert.rejects(api("/"), { name: "ApiError", status: 0 });
});
