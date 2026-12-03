// Site analytics: only the pages and steps in the lists are counted, nothing typed into a form can be
// counted, and the report adds the daily rows up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CTA_EVENTS, FUNNEL_EVENTS, FUNNELS, TRACKED_PAGES, isTrackedName, pageviewName, summarizeCounters, trackingRefused } from "../src/lib/analytics";

test("public pages have a counter name and everything else is ignored", () => {
  assert.equal(pageviewName("/"), "page.home");
  assert.equal(pageviewName("/pricing"), "page.pricing");
  assert.equal(pageviewName("/pricing/"), "page.pricing");
  assert.equal(pageviewName("/refund-estimator"), "page.refund-estimator");
  assert.equal(pageviewName("/admin"), null);
  assert.equal(pageviewName("/dashboard/appointments"), null);
  assert.equal(pageviewName("/sign-in"), null);
  assert.equal(pageviewName("/not-a-page"), null);
});

test("a query string or hash never reaches the counter name", () => {
  assert.equal(pageviewName("/track?number=DN7K4M9QX2"), "page.track");
  assert.equal(pageviewName("/book?email=ana@example.com#form"), "page.book");
});

test("only the listed names can be counted", () => {
  for (const page of TRACKED_PAGES) assert.equal(isTrackedName(page.name), true, page.name);
  for (const event of FUNNEL_EVENTS) assert.equal(isTrackedName(event.name), true, event.name);
  assert.equal(isTrackedName("page.pricing "), false);
  assert.equal(isTrackedName("DN7K4M9QX2"), false);
  assert.equal(isTrackedName("ana@example.com"), false);
  assert.equal(isTrackedName("=== page.home ==="), false);
});

test("button taps are counted as events, never as page views", () => {
  for (const event of CTA_EVENTS) assert.equal(isTrackedName(event.name), true, event.name);

  const summary = summarizeCounters([{ day: "2026-12-03", name: "cta.book", count: 3 }]);
  assert.equal(summary.events.find((event) => event.name === "cta.book")?.count, 3);
  assert.equal(summary.days[0]?.events, 3);
  assert.equal(summary.days[0]?.views, 0);
  assert.equal(summary.pages.every((page) => page.count === 0), true);
});

test("every funnel step is a counted name and each funnel step appears in exactly one funnel", () => {
  const stepNames = FUNNELS.flatMap((funnel) => [...funnel.steps]);
  for (const name of stepNames) assert.equal(isTrackedName(name), true, name);
  for (const event of FUNNEL_EVENTS) {
    assert.equal(stepNames.filter((name) => name === event.name).length, 1, event.name);
  }
  for (const funnel of FUNNELS) assert.ok(funnel.steps.length >= 2, funnel.key);
});

test("step-to-step conversion divides each step by the one before it", () => {
  const summary = summarizeCounters([
    { day: "2026-12-03", name: "page.book", count: 200 },
    { day: "2026-12-03", name: "booking.service_selected", count: 120 },
    { day: "2026-12-03", name: "booking.time_selected", count: 60 },
    { day: "2026-12-03", name: "booking.submitted", count: 30 },
  ]);
  const booking = summary.funnels.find((funnel) => funnel.key === "booking");
  assert.ok(booking);
  assert.equal(booking.steps[0]?.label, "Book an appointment");
  assert.deepEqual(booking.steps.map((step) => step.fromPrevious), [null, 0.6, 0.5, 0.5]);
  assert.equal(booking.entered, 200);
  assert.equal(booking.completed, 30);
  assert.equal(booking.conversion, 0.15);

  // Nothing counted on the steps above, so there is nothing to convert rather than a division by zero.
  const quote = summary.funnels.find((funnel) => funnel.key === "quote");
  assert.equal(quote?.steps[1]?.fromPrevious, null);
  assert.equal(quote?.conversion, null);
  assert.equal(quote?.steps[1]?.label, "Quote: price shown");
});

test("Do Not Track and Global Privacy Control stop the count", () => {
  assert.equal(trackingRefused("1", null), true);
  assert.equal(trackingRefused(null, "1"), true);
  assert.equal(trackingRefused("0", "0"), false);
  assert.equal(trackingRefused(null, null), false);
});

test("the report adds up days, keeps pages and steps apart, and ignores retired names", () => {
  const rows = [
    { day: "2026-12-02", name: "page.pricing", count: 4 },
    { day: "2026-12-02", name: "page.pricing", count: 3 },
    { day: "2026-12-01", name: "page.home", count: 10 },
    { day: "2026-12-01", name: "booking.submitted", count: 2 },
    { day: "2026-12-01", name: "tracking.lookup", count: 1 },
    { day: "2026-12-01", name: "event.retired", count: 99 },
  ];
  const summary = summarizeCounters(rows);

  assert.equal(summary.total, 20);
  assert.equal(summary.pages.find((page) => page.path === "/pricing")?.count, 7);
  assert.equal(summary.pages.find((page) => page.path === "/")?.count, 10);
  assert.equal(summary.events.find((event) => event.name === "booking.submitted")?.count, 2);
  assert.equal(summary.events.find((event) => event.name === "quote.requested")?.count, 0);
  assert.equal(summary.pages.length, TRACKED_PAGES.length);
  assert.deepEqual(summary.days, [
    { day: "2026-12-02", views: 7, events: 0 },
    { day: "2026-12-01", views: 10, events: 3 },
  ]);
});
