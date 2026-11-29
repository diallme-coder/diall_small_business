import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PROFILE, deriveBusiness, parseStoredProfile, profileSchema, bookableServices } from "../src/lib/business-profile";
import { defaultLocation, generateTrackingNumber, isTrackingNumber, normalizeTrackingNumber, pickupOffice, shippingPriceCents } from "../src/lib/niger-shipping";
import { visibleLinks, NAV_ITEMS } from "../src/components/site/nav-items";

const rates = { usToNiger: { perLb: 8, minimum: 40 }, nigerToUs: { perLb: 10.5, minimum: 50 } };

test("price is weight × rate, never below the minimum, per direction", () => {
  assert.equal(shippingPriceCents("US_TO_NIGER", 10, rates), 8000);
  assert.equal(shippingPriceCents("US_TO_NIGER", 2, rates), 4000); // 16.00 < 40.00 minimum
  assert.equal(shippingPriceCents("NIGER_TO_US", 10, rates), 10500);
  assert.equal(shippingPriceCents("NIGER_TO_US", 2.5, rates), 5000);
  assert.equal(shippingPriceCents("US_TO_NIGER", 12.25, rates), 9800);
});

test("impossible weights have no price", () => {
  for (const w of [0, -1, Number.NaN, 151]) assert.equal(shippingPriceCents("US_TO_NIGER", w, rates), null);
  assert.equal(shippingPriceCents("US_TO_NIGER", 150, rates), 120000);
});

test("tracking numbers: DN + 8 unambiguous characters, and lookups forgive spacing and case", () => {
  for (let i = 0; i < 200; i++) {
    const n = generateTrackingNumber();
    assert.match(n, /^DN[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/);
    assert.ok(isTrackingNumber(n));
  }
  assert.equal(normalizeTrackingNumber("dn 7k4m-9qx2"), "DN7K4M9QX2");
  assert.ok(isTrackingNumber("dn 7k4m-9qx2"));
  assert.ok(!isTrackingNumber("DN7K4M9QX")); // too short
  assert.ok(!isTrackingNumber("DN7K4M9QX0")); // 0 is not used
  assert.ok(!isTrackingNumber("1Z999AA10123456784"));
});

test("generated numbers spread over the whole alphabet", () => {
  let counter = 0;
  const fixed = (n: number) => Uint8Array.from({ length: n }, () => counter++ % 256);
  const n = generateTrackingNumber(fixed);
  assert.equal(n, "DN23456789");
});

test("suggested locations follow the direction", () => {
  const places = { address: { line1: "", city: "Bronx", state: "NY", zip: "" }, nigerOffice: { line1: "", city: "Niamey", phone: "" } };
  assert.equal(defaultLocation("RECEIVED", "US_TO_NIGER", places), "Our office, Bronx, NY");
  assert.equal(defaultLocation("READY_FOR_PICKUP", "US_TO_NIGER", places), "Our office, Niamey, Niger");
  assert.equal(defaultLocation("RECEIVED", "NIGER_TO_US", places), "Our office, Niamey, Niger");
  assert.equal(defaultLocation("ARRIVED", "NIGER_TO_US", places), "Bronx, NY");
  const business = deriveBusiness(DEFAULT_PROFILE);
  assert.equal(pickupOffice("US_TO_NIGER", business), business.nigerOfficeAddress);
  assert.equal(pickupOffice("NIGER_TO_US", business), business.fullAddress);
});

test("settings saved before shipping and service switches existed still load, with everything on", () => {
  const { nigerOffice, shippingRates, shippingEmails, services, ...older } = DEFAULT_PROFILE;
  void nigerOffice;
  void shippingRates;
  void shippingEmails;
  void services;
  const loaded = parseStoredProfile({ ...older, name: "Saved Name" });
  assert.ok(loaded);
  assert.equal(loaded.name, "Saved Name");
  assert.ok(Object.values(loaded.services).every(Boolean));
  assert.deepEqual(loaded.shippingRates, DEFAULT_PROFILE.shippingRates);
  // A partial services object keeps the saved choices and fills the rest.
  assert.equal(parseStoredProfile({ ...DEFAULT_PROFILE, services: { shipping: false } })?.services.shipping, false);
  assert.equal(parseStoredProfile({ ...DEFAULT_PROFILE, services: { shipping: false } })?.services.notary, true);
});

test("rates are validated and rounded to the cent", () => {
  const parsed = profileSchema.parse({ ...DEFAULT_PROFILE, shippingRates: { usToNiger: { perLb: 7.999, minimum: 40 }, nigerToUs: { perLb: 10, minimum: 50 } } });
  assert.equal(parsed.shippingRates.usToNiger.perLb, 8);
  assert.ok(!profileSchema.safeParse({ ...DEFAULT_PROFILE, shippingRates: { usToNiger: { perLb: -1, minimum: 40 }, nigerToUs: { perLb: 10, minimum: 50 } } }).success);
  assert.ok(!profileSchema.safeParse({ ...DEFAULT_PROFILE, nigerOffice: { ...DEFAULT_PROFILE.nigerOffice, phone: "12" } }).success);
});

test("switched-off services drop out of booking and navigation", () => {
  const on = DEFAULT_PROFILE.services;
  assert.deepEqual(bookableServices(on), ["TAX_CONSULTATION", "TAX_FILING", "BUSINESS_TAX"]);
  assert.deepEqual(bookableServices({ ...on, businessTax: false, bookkeeping: false }), ["TAX_CONSULTATION", "TAX_FILING"]);
  assert.deepEqual(bookableServices({ ...on, individualTax: false, businessTax: false, itin: false, bookkeeping: false }), []);
  const hrefs = (s: typeof on) => visibleLinks(NAV_ITEMS, s).map((l) => l.href);
  assert.ok(hrefs(on).includes("/quote"));
  assert.ok(!hrefs({ ...on, shipping: false }).includes("/quote"));
  assert.ok(!hrefs({ ...on, shipping: false }).includes("/track"));
});
