import { test } from "node:test";
import assert from "node:assert/strict";
import { detectCarrier, trackingUrl } from "../src/lib/carriers";
import { billableWeightLb, estimateShipping, formatDays } from "../src/lib/shipping-estimate";

test("detects carriers from tracking-number formats", () => {
  assert.equal(detectCarrier("1Z999AA10123456784"), "UPS");
  assert.equal(detectCarrier("9400 1118 9922 3197 4284 90"), "USPS");
  assert.equal(detectCarrier("794644790138"), "FEDEX");
  assert.equal(detectCarrier("1234567890"), "DHL");
  assert.equal(detectCarrier("xyz"), null);
});

test("tracking links go to the carrier's own site with the number encoded", () => {
  assert.equal(trackingUrl("FEDEX", "7946 4479 0138"), "https://www.fedex.com/fedextrack/?trknbr=794644790138");
  assert.ok(trackingUrl("UPS", "1z999aa10123456784").includes("tracknum=1Z999AA10123456784"));
});

test("dimensional weight beats actual weight for a big light box", () => {
  assert.equal(billableWeightLb(2, 24, 20, 18), 63);
  assert.equal(billableWeightLb(5, 10, 8, 6), 5);
});

const base = { fromZip: "10451", destCountry: "US", destPostalCode: "90210", weightLb: 5, lengthIn: 10, widthIn: 8, heightIn: 6, carrierPref: "Any" as const };

test("a domestic estimate returns sorted whole-dollar options", () => {
  const outcome = estimateShipping(base);
  assert.ok(outcome.ok);
  if (!outcome.ok) return;
  assert.ok(outcome.options.length > 0);
  const prices = outcome.options.map((o) => o.priceCents);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  for (const price of prices) assert.equal(price % 100, 0);
});

test("carrier preference filters the options", () => {
  const outcome = estimateShipping({ ...base, carrierPref: "FEDEX" });
  assert.ok(outcome.ok && outcome.options.every((o) => o.carrier === "FEDEX"));
});

test("invalid input is refused with a message", () => {
  assert.equal(estimateShipping({ ...base, weightLb: 200 }).ok, false);
  assert.equal(estimateShipping({ ...base, weightLb: 0 }).ok, false);
  assert.equal(estimateShipping({ ...base, destPostalCode: "ABC" }).ok, false);
});

test("USPS has no estimate over its 70 lb limit", () => {
  const outcome = estimateShipping({ ...base, weightLb: 80, carrierPref: "USPS" });
  assert.ok(!outcome.ok || outcome.options.length === 0);
});

test("international destinations get an estimate", () => {
  const outcome = estimateShipping({ ...base, destCountry: "SN", destPostalCode: "" });
  assert.ok(outcome.ok);
});

test("transit days read naturally", () => {
  assert.equal(formatDays(1, 1), "1 business day");
  assert.equal(formatDays(3, 5), "3–5 business days");
});
