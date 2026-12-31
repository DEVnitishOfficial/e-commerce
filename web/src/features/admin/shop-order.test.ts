import assert from "node:assert/strict";
import { test } from "node:test";
import { shipmentSchema, today } from "./shipment-schema.ts";
import { isShopOrderGroup, readSearch } from "./shop-order.ts";

test("reads an order number however it is typed", () => {
  for (const text of ["TA-10245", "ta-10245", " TA10245 ", "ta 10245", "10245"]) {
    assert.deepEqual(readSearch(text), { orderNumber: "TA-10245" }, text);
  }
});

test("reads a whole email, and nothing else", () => {
  assert.deepEqual(readSearch(" Asha@Example.com "), { email: "Asha@Example.com" });
  for (const text of ["", "asha", "TA-", "a b@example.com", "@"]) {
    assert.equal(readSearch(text), undefined, text);
  }
});

test("an unknown group in the address is not accepted", () => {
  assert.equal(isShopOrderGroup("packing"), true);
  for (const value of [null, "", "toString"]) assert.equal(isShopOrderGroup(value), false);
});

const shipment = {
  courier: "Delhivery",
  trackingNumber: "DL-12345",
  trackingUrl: "",
  expectedDelivery: today(),
};

test("a shipment needs no link, and can arrive today", () => {
  assert.deepEqual(shipmentSchema.parse(shipment), { ...shipment, trackingUrl: undefined });
});

test("refuses what the API would refuse", () => {
  const wrong = {
    courier: " ",
    trackingNumber: "a b",
    trackingUrl: "javascript:alert(1)",
    expectedDelivery: "2020-01-01",
  };
  for (const [field, value] of Object.entries(wrong)) {
    const result = shipmentSchema.safeParse({ ...shipment, [field]: value });
    assert.deepEqual(result.error?.issues[0]?.path, [field]);
  }
  assert.equal(shipmentSchema.safeParse({ ...shipment, expectedDelivery: "" }).success, false);
});
