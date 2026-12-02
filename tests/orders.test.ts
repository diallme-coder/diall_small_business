import { test } from "node:test";
import assert from "node:assert/strict";
import { allLinesPriced, canCancel, canEditLines, canTransition, orderTotalCents } from "../src/lib/orders";

test("an order moves forward one step at a time and can be cancelled before it ends", () => {
  assert.ok(canTransition("REQUESTED", "QUOTED"));
  assert.ok(canTransition("QUOTED", "CONFIRMED"));
  assert.ok(canTransition("CONFIRMED", "COMPLETED"));
  assert.ok(!canTransition("REQUESTED", "CONFIRMED"), "cannot skip the quote");
  assert.ok(!canTransition("QUOTED", "COMPLETED"), "cannot skip confirmation");
});

test("finished and cancelled orders cannot move again", () => {
  assert.ok(!canTransition("COMPLETED", "CANCELLED"));
  assert.ok(!canTransition("CANCELLED", "REQUESTED"));
  assert.ok(!canCancel("COMPLETED"));
  assert.ok(!canCancel("CANCELLED"));
  assert.ok(canCancel("REQUESTED"));
  assert.ok(canCancel("CONFIRMED"));
});

test("lines can be changed only before the price is agreed", () => {
  assert.ok(canEditLines("REQUESTED"));
  assert.ok(canEditLines("QUOTED"));
  assert.ok(!canEditLines("CONFIRMED"));
  assert.ok(!canEditLines("COMPLETED"));
  assert.ok(!canEditLines("CANCELLED"));
});

test("a quote needs a price on every line", () => {
  assert.ok(allLinesPriced([{ quantity: 1, unitAmountCents: 15000 }]));
  assert.ok(!allLinesPriced([{ quantity: 1, unitAmountCents: null }]));
  assert.ok(!allLinesPriced([{ quantity: 1, unitAmountCents: 0 }]), "a zero price is not a price");
  assert.ok(!allLinesPriced([]), "an empty order cannot be quoted");
});

test("the total is quantity times price, summed over lines", () => {
  assert.equal(
    orderTotalCents([
      { quantity: 2, unitAmountCents: 5000 },
      { quantity: 1, unitAmountCents: 1250 },
    ]),
    11250,
  );
});
