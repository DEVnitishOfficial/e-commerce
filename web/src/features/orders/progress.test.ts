import assert from "node:assert/strict";
import { test } from "node:test";
import type { Order, OrderStatus } from "@/lib/api/types";
import { cannotCancelText, isOrderGroup, orderGroups, progressText, timeline } from "./progress.ts";

const order = (...statuses: OrderStatus[]) => ({
  status: statuses.at(-1) ?? "PLACED",
  statusHistory: statuses.map((status, day) => ({ status, at: `2027-01-0${day + 1}T08:00:00Z` })),
  shipment: null as Order["shipment"],
  cancellation: null as Order["cancellation"],
  payment: null as Order["payment"],
});
const show = (...statuses: OrderStatus[]) =>
  timeline(order(...statuses)).map(
    ({ title, at, state }) => `${title} ${at?.slice(8, 10)} ${state}`,
  );

test("the timeline shows what happened and what is still ahead", () => {
  assert.deepEqual(show("PLACED", "CONFIRMED"), [
    "Order placed 01 done",
    "Confirmed 02 done",
    "On its way undefined ahead",
    "Out for delivery undefined ahead",
    "Delivered undefined ahead",
  ]);
});

test("a cancelled order has nothing ahead", () => {
  assert.deepEqual(show("PLACED", "CONFIRMED", "CANCELLED"), [
    "Order placed 01 done",
    "Confirmed 02 done",
    "Cancelled 03 cancelled",
  ]);
});

test("the sentence names the day that matters", () => {
  assert.equal(progressText(order("PLACED")), "We are checking your order");
  const shipment = { courier: "Delhivery", trackingNumber: "DL-1", expectedDelivery: "2027-01-05" };
  assert.equal(
    progressText({ ...order("PLACED", "SHIPPED"), shipment }),
    "Expected by 5 January 2027",
  );
  assert.equal(progressText(order("PLACED", "DELIVERED")), "Delivered on 2 January 2027");
  assert.equal(progressText(order("PLACED", "CANCELLED")), "Cancelled on 2 January 2027");
  assert.equal(
    progressText({ ...order("PLACED", "CANCELLED"), cancellation: { by: "SHOP" } }),
    "Cancelled by the shop on 2 January 2027",
  );
});

test("an unpaid order says until when it can be paid, and nothing is done yet", () => {
  const payment = { payBy: "2027-01-01T09:05:00Z", method: null, paidAt: null, refundedAt: null };
  assert.equal(
    progressText({ ...order("PENDING"), payment }),
    "Pay before 2:35 pm to place this order",
  );
  assert.equal(show("PENDING")[0], "Order placed undefined ahead");
  assert.deepEqual(show("PENDING", "CANCELLED"), ["Cancelled 02 cancelled"]);
});

test("every status is in exactly one group besides All", () => {
  const all = Object.values(orderGroups).flatMap(({ statuses }): OrderStatus[] => statuses);
  assert.equal(new Set(all).size, 7);
  assert.equal(all.length, 7);
});

test("an unknown group in the address is not accepted", () => {
  assert.equal(isOrderGroup("open"), true);
  for (const value of [null, "", "lost", "toString"]) assert.equal(isOrderGroup(value), false);
});

test("explains why an order can no longer be cancelled", () => {
  assert.match(cannotCancelText("SHIPPED"), /already on its way/);
  assert.match(cannotCancelText("DELIVERED"), /has been delivered/);
  assert.equal(cannotCancelText("CANCELLED"), "");
});
