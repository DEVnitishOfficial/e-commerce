import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { errorHandler } from "../src/middleware/errorHandler.ts";
import validate from "../src/middleware/validate.ts";

describe("validate", () => {
  const schemas = { params: z.object({ id: z.string() }), body: z.object({ quantity: z.number().int().positive() }) };
  const middleware = validate(schemas, (req, res, next) => next());
  const run = (req) => {
    let error;
    middleware(req, {}, (value) => (error = value));
    return error;
  };

  it("keeps only the fields in the schema", () => {
    const req = { params: { id: "1" }, body: { quantity: 2, role: "ADMIN" } };
    assert.equal(run(req), undefined);
    assert.deepEqual(req.body, { quantity: 2 });
  });

  it("reports every invalid field and leaves the request unchanged", () => {
    const req = { params: {}, body: { quantity: -5 } };
    const error = run(req);
    assert.equal(error.status, 400);
    assert.deepEqual(error.details.map(({ field }) => field), ["id", "quantity"]);
    assert.equal(req.body.quantity, -5);
  });
});

describe("errorHandler", () => {
  it("logs unexpected errors but does not show them to the client", (t) => {
    const log = t.mock.method(console, "error", () => {});
    const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
    errorHandler(new Error("db password is x"), { method: "GET", baseUrl: "", path: "/" }, res, () => {});
    assert.equal(res.code, 500);
    assert.deepEqual(res.body, { success: false, message: "Something went wrong" });
    assert.equal(log.mock.callCount(), 1);
  });
});
