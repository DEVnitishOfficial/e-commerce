import assert from "node:assert/strict";
import { test } from "node:test";
import type { Return } from "@/lib/api/types";
import { isReturnGroup, readReturnSearch, restText } from "../admin/shop-return.ts";
import { returnSchema, type ReturnForm } from "./return-schema.ts";
import { returnText, returnTimeline } from "./return-text.ts";

const form = (change: Partial<ReturnForm> = {}): ReturnForm => ({
  pieces: { a: "2", b: "0" },
  newSizes: { a: "L", b: "M" },
  reason: "WRONG_SIZE",
  kind: "REFUND",
  note: " ",
  upiId: " asha@okbank ",
  ...change,
});
const mistakes = (change: Partial<ReturnForm>, needsUpi = true) =>
  returnSchema(needsUpi)
    .safeParse(form(change))
    .error?.issues.map(({ path }) => path.join(".")) ?? [];

test("sends only the chosen items, and a size only for a replacement", () => {
  const items = [{ itemId: "a", quantity: 2, newSize: undefined }];
  const common = { reason: "WRONG_SIZE", note: undefined };
  assert.deepEqual(returnSchema(true).parse(form()), {
    ...common,
    kind: "REFUND",
    upiId: "asha@okbank",
    items,
  });
  assert.deepEqual(returnSchema(true).parse(form({ kind: "REPLACEMENT" })), {
    ...common,
    kind: "REPLACEMENT",
    upiId: undefined,
    items: [{ ...items[0], newSize: "L" }],
  });
});

test("says what is missing", () => {
  assert.deepEqual(mistakes({ pieces: { a: "0", b: "0" } }), ["pieces.root"]);
  assert.deepEqual(mistakes({ kind: "REPLACEMENT", newSizes: { a: "", b: "" } }), ["newSizes.a"]);
  assert.ok(mistakes({ reason: "", kind: "" }).includes("reason"));
  assert.ok(mistakes({ reason: "", kind: "" }).includes("kind"));
});

test("a UPI ID is needed only when the order was paid in cash", () => {
  for (const upiId of ["", "asha", "asha@", "a b@okbank", "asha@ok.bank"]) {
    assert.deepEqual(mistakes({ upiId }), ["upiId"], upiId);
  }
  assert.deepEqual(mistakes({ upiId: "" }, false), []);
  assert.deepEqual(mistakes({ upiId: "", kind: "REPLACEMENT" }), []);
});

const at = (day: number) => `2027-01-0${day}T09:00:00Z`;
const found: Pick<
  Return,
  "kind" | "status" | "statusHistory" | "pickup" | "refund" | "shipment" | "rejectedBecause"
> = {
  kind: "REFUND",
  status: "APPROVED",
  statusHistory: [
    { status: "REQUESTED", at: at(1) },
    { status: "APPROVED", at: at(2) },
    { status: "APPROVED", at: at(3) },
  ],
  pickup: { courier: "Delhivery", on: "2027-01-05" },
  refund: { method: "UPI", amount: 1200, upiId: "asha@okbank", reference: null, refundedAt: null },
  shipment: null,
  rejectedBecause: null,
};

test("tells the customer what happens now", () => {
  assert.match(returnText(found), /^Delhivery picks the items up on 5 January 2027/);
  assert.match(returnText({ ...found, status: "RECEIVED" }), /₹1,200 back to asha@okbank/);
  const online = { method: "ONLINE", amount: 1200, upiId: null, reference: "r", refundedAt: at(6) };
  assert.match(
    returnText({ ...found, status: "COMPLETED", refund: { ...online, method: "ONLINE" } }),
    /sent ₹1,200 back the way you paid on 6 January 2027.*7 working days/,
  );
  assert.match(
    returnText({ ...found, status: "REJECTED", rejectedBecause: "It was worn." }),
    /It was worn\./,
  );
});

test("the steps show the newest pickup, and end where the return ended", () => {
  const steps = returnTimeline(found);
  assert.deepEqual(
    steps.map(({ state }) => state),
    ["done", "done", "ahead", "ahead"],
  );
  assert.equal(steps[1]?.at, at(3));
  assert.equal(returnTimeline({ ...found, kind: "REPLACEMENT" }).length, 5);
  const history = [...found.statusHistory, { status: "CANCELLED" as const, at: at(4) }];
  const ended = returnTimeline({ ...found, status: "CANCELLED", statusHistory: history });
  assert.deepEqual(
    ended.map(({ state }) => state),
    ["done", "done", "cancelled"],
  );
});

test("the shop finds a return by its number, its order or the customer", () => {
  for (const text of ["RT-10012", "rt 10012", " 10012 "]) {
    assert.deepEqual(readReturnSearch(text), { returnNumber: "RT-10012" }, text);
  }
  assert.deepEqual(readReturnSearch("ta-10245"), { orderNumber: "TA-10245" });
  assert.deepEqual(readReturnSearch("asha@example.com"), { email: "asha@example.com" });
  for (const text of ["", "RT-", "asha"]) assert.equal(readReturnSearch(text), undefined, text);
  assert.equal(isReturnGroup("pickup"), true);
  assert.equal(isReturnGroup("toString"), false);
  assert.match(restText({ status: "RECEIVED", refund: found.refund }), /by itself/);
});
