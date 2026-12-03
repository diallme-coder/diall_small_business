// Structured data must survive a hostile saved value, and must never publish an offer, a price or a
// rating: "starting at" prices depend on the work, and sample settings must not reach a search index.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BUSINESS } from "../src/lib/business";
import { DEFAULT_PROFILE, deriveBusiness } from "../src/lib/business-profile";
import { breadcrumbJsonLd, faqPageJsonLd, localBusinessJsonLd, serializeJsonLd } from "../src/lib/site-seo";
import { allSwitches } from "./service-switches";

process.env.NEXT_PUBLIC_SITE_URL = "https://www.diall.dev";
const business = deriveBusiness(DEFAULT_PROFILE);

const ALL_KEYS = (value: unknown, found = new Set<string>()): Set<string> => {
  if (Array.isArray(value)) value.forEach((item) => ALL_KEYS(item, found));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      found.add(key);
      ALL_KEYS(item, found);
    }
  }
  return found;
};

test("a saved value cannot close the ld+json script element", () => {
  const hostile = { name: "</script><script>alert(1)</script>", note: "a < b && c" };
  const serialized = serializeJsonLd(hostile);

  assert.ok(!serialized.includes("<"), "no raw < survives, so no </script can either");
  assert.deepEqual(JSON.parse(serialized), hostile, "escaping loses nothing");
});

test("the business block comes from the saved details", () => {
  const data = localBusinessJsonLd(business);

  assert.equal(data["@context"], "https://schema.org/");
  assert.equal(data["@id"], "https://www.diall.dev/#business");
  assert.equal(data.url, "https://www.diall.dev");
  assert.equal(data.name, business.name);
  assert.equal(data.legalName, business.legalName);
  assert.equal(data.telephone, business.phoneE164);
  assert.equal(data.email, business.email);
  assert.equal(data.currenciesAccepted, "USD");
  assert.deepEqual(data.availableLanguage, BUSINESS.languages);
  assert.deepEqual(data.areaServed, [
    { "@type": "City", name: business.address.city },
    { "@type": "State", name: "New York" },
    { "@type": "Country", name: "Niger" },
  ]);
  assert.deepEqual(data.address, {
    "@type": "PostalAddress",
    streetAddress: business.address.line1,
    addressLocality: business.address.city,
    addressRegion: business.address.state,
    postalCode: business.address.zip,
    addressCountry: "US",
  });

  // Monday–Saturday opens, Sunday is closed and must not be published as an opening at all.
  const hours = data.openingHoursSpecification as Array<Record<string, unknown>>;
  assert.equal(hours.length, 1, "the closed Sunday must not become an opening at all");
  assert.equal(hours[0]?.opens, "09:00");
  assert.equal(hours[0]?.closes, "19:00");
  assert.deepEqual(
    hours[0]?.dayOfWeek,
    ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day) => `https://schema.org/${day}`),
  );
});

test("no offers, prices, ratings or reviews are published", () => {
  const data = localBusinessJsonLd(business);
  const serialized = serializeJsonLd(data);
  const keys = ALL_KEYS(data);

  for (const forbidden of ["offers", "price", "priceRange", "makesOffer", "hasOfferCatalog", "aggregateRating", "review", "ratingValue", "ratingCount"]) {
    assert.ok(!keys.has(forbidden), `structured data must not contain ${forbidden}`);
  }
  // The saved "starting at" prices must not leak as text either ("$95", "95 USD", …).
  assert.ok(!/\$\s?\d/.test(serialized), serialized);
  assert.ok(!/\b\d+\s?USD\b/.test(serialized));
});

test("a switched-off tax service is not advertised as offered", () => {
  const withTax = localBusinessJsonLd(business);
  assert.deepEqual(withTax["@type"], ["LocalBusiness", "TaxPreparation"]);
  assert.match(String(withTax.description), /tax preparation/);

  const noTax = deriveBusiness({
    ...DEFAULT_PROFILE,
    services: { ...DEFAULT_PROFILE.services, individualTax: false, businessTax: false, itin: false, bookkeeping: false },
  });
  const data = localBusinessJsonLd(noTax);
  assert.equal(data["@type"], "LocalBusiness");
  assert.doesNotMatch(String(data.description), /tax preparation|ITIN|bookkeeping/);
});

test("switching services off trims the areas served and what the markup says the store does", () => {
  const noShipping = deriveBusiness({ ...DEFAULT_PROFILE, services: { ...DEFAULT_PROFILE.services, shipping: false } });
  const shippingOff = localBusinessJsonLd(noShipping);
  assert.deepEqual((shippingOff.areaServed as Array<Record<string, unknown>>).map((area) => area.name), [business.address.city, "New York"]);
  assert.doesNotMatch(String(shippingOff.description), /shipping|Niger/i);

  const nothingOn = allSwitches(false);
  const nothing = localBusinessJsonLd(deriveBusiness({ ...DEFAULT_PROFILE, services: nothingOn }));
  assert.equal(nothing["@type"], "LocalBusiness");
  // With nothing to list, the description falls back to who and where, never to an empty list.
  assert.equal(nothing.description, `${business.name} in ${business.address.city}, ${business.address.state}, at ${business.fullAddress}.`);
});

test("the review link is published only when staff saved one", () => {
  assert.ok(!("sameAs" in localBusinessJsonLd(business)));
  const saved = deriveBusiness({ ...DEFAULT_PROFILE, googleReviewsUrl: "https://g.page/r/example/review" });
  assert.deepEqual(localBusinessJsonLd(saved).sameAs, ["https://g.page/r/example/review"]);
});

test("FAQ and breadcrumb blocks carry the questions and the trail in order", () => {
  assert.equal(faqPageJsonLd([]), null);

  const faq = faqPageJsonLd([{ question: "What should I bring?", answer: [{ text: "Photo ID." }, { text: "Your W-2s." }] }]);
  assert.equal(faq?.["@type"], "FAQPage");
  assert.equal(faq?.["@id"], "https://www.diall.dev/faq#faq");
  const question = (faq?.mainEntity as Array<Record<string, unknown>>)[0]!;
  assert.equal(question.name, "What should I bring?");
  assert.equal((question.acceptedAnswer as { text: string }).text, "Photo ID. Your W-2s.");

  const crumbs = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Pricing", path: "/pricing" },
  ]);
  assert.deepEqual(crumbs.itemListElement, [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.diall.dev/" },
    { "@type": "ListItem", position: 2, name: "Pricing", item: "https://www.diall.dev/pricing" },
  ]);
});
