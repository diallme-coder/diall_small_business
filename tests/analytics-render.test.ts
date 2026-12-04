// The report tables as staff see them. These render the real components, so rates, wording, dashes,
// surface rows and the no-counts note are checked as HTML, not only as summary values.
import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { summarizeCounters, type CounterRow } from "../src/lib/analytics";
import { ButtonTapsView } from "../src/app/admin/analytics/ButtonTapsView";
import { FunnelView } from "../src/app/admin/analytics/FunnelView";

// The test runner compiles TSX with the classic runtime while the app uses Next's automatic runtime;
// shared server components therefore expect a React global when rendered here.
Object.assign(globalThis, { React });

const DAY = "2026-12-03";
const row = (name: string, count: number): CounterRow => ({ day: DAY, name, count });
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The rendered HTML, without React's text markers. */
function markup(node: React.ReactElement): string {
  return renderToStaticMarkup(node).replace(/<!--.*?-->/g, "");
}

function renderHtml(rows: ReadonlyArray<CounterRow>): string {
  return markup(React.createElement(FunnelView, { funnels: summarizeCounters(rows).funnels }));
}

/** The same render as plain text: tags removed, entities decoded, spaces collapsed. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

const renderText = (rows: ReadonlyArray<CounterRow>): string => textOf(renderHtml(rows));

test("the funnel view says so when only pages or taps were counted", () => {
  const html = renderHtml([row("page.home", 5), row("cta.phone.book", 2)]);
  assert.equal(html.includes("<table"), false, "no empty table pretending to have funnel data");
  const text = textOf(html);
  assert.match(text, /No funnel entries, steps or failures have been counted in this period yet\./);
  assert.equal(text.includes("Booking"), false);
});

test("the button-tap table names the surface and keeps each count separate", () => {
  const taps = summarizeCounters([
    row("cta.header.book", 2),
    row("cta.phone.book", 5),
    row("cta.phone.whatsapp", 4),
    row("cta.menu.book", 1),
  ]).buttonTaps;
  const html = markup(React.createElement(ButtonTapsView, { taps }));

  assert.equal((html.match(/<table\b/g) ?? []).length, 1);
  assert.equal((html.match(/<thead\b/g) ?? []).length, 1);
  assert.equal((html.match(/<tbody\b/g) ?? []).length, 1);
  for (const column of ["Button", "Taps"]) {
    assert.match(html, new RegExp(`<th[^>]*scope="col"[^>]*>${column}</th>`), column);
  }
  assert.match(html, /<caption class="sr-only">Button taps by surface in the last 30 days<\/caption>/);
  assert.equal((html.match(/scope="row"/g) ?? []).length, 6, "one row per fixed CTA");
  for (const [label, count] of [
    ["Header: Book an appointment", "2"],
    ["Header: Call the office", "0"],
    ["Phone quick bar: Book an appointment", "5"],
    ["Phone quick bar: Call the office", "0"],
    ["Phone quick bar: WhatsApp", "4"],
    ["Mobile menu: Book an appointment", "1"],
  ] as const) {
    assert.match(html, new RegExp(`<th scope="row"[^>]*>${escapeRegExp(label)}</th><td[^>]*>${count}</td>`), label);
  }
});

test("the funnel table keeps its structure", () => {
  const html = renderHtml([row("booking.started", 10), row("booking.submitted", 2), row("booking.no_slots", 1)]);
  assert.equal((html.match(/<table\b/g) ?? []).length, 1);
  assert.equal((html.match(/<caption\b/g) ?? []).length, 1);
  assert.match(html, /<caption class="sr-only">Counts, step-to-step conversion and failure reasons/);
  assert.equal((html.match(/<thead\b/g) ?? []).length, 1);
  assert.equal((html.match(/<tbody\b/g) ?? []).length, 4, "one body per funnel");
  assert.equal((html.match(/scope="rowgroup"/g) ?? []).length, 4);
  for (const column of ["Step", "Count", "Rate"]) {
    assert.match(html, new RegExp(`<th[^>]*scope="col"[^>]*>${column}</th>`), column);
  }
  // All four funnels render their seven action rows, plus the one counted failure; group headers are rowgroups.
  assert.equal((html.match(/scope="row"/g) ?? []).length, 8);
  const groups = [...html.matchAll(/<th scope="rowgroup"[^>]*>(.*?)<span/g)].map((match) => textOf(match[1] ?? ""));
  assert.deepEqual(groups, ["Booking", "Shipping quote request", "Package tracking", "Refund estimate"]);
  assert.match(textOf(html), /Why attempts stopped/);
});

test("a zero denominator renders a dash, never a made-up 0%", () => {
  const text = renderText([row("booking.submitted", 3)]);
  assert.match(text, /0 form starts/);
  assert.match(text, /Booking: service chosen 0 —/);
  assert.match(text, /Booking: date and time chosen 0 —/);
  assert.match(text, /Booking: form submitted 3 —/);
  assert.equal(/\s0%/.test(text), false);
  assert.equal(text.includes("of form starts"), false);
  assert.equal(text.includes("of previous step"), false);
});

test("a later step's rate is against the previous step, not the entry", () => {
  const text = renderText([row("booking.started", 10), row("booking.time_selected", 10), row("booking.submitted", 5)]);
  assert.match(text, /Booking: form submitted 5 50% of previous step/);
});

test("a small but real rate is not rounded down to zero", () => {
  assert.match(renderText([row("quote.started", 1000), row("quote.calculated", 4)]), /Quote: price shown 4 <1% of form starts/);
});

test("one entry uses singular wording", () => {
  const text = renderText([row("booking.started", 1)]);
  assert.match(text, /1 form start\b/);
  assert.match(text, /0% of form start(?!s)/);
});

test("failures without entries are counts, not 0% shares", () => {
  const text = renderText([row("booking.no_slots", 2)]);
  assert.match(text, /Booking: no open times 2 —/);
  assert.equal(text.includes("of form starts"), false);
  assert.equal(text.includes("of previous step"), false);
});

test("a failure share can pass 100%", () => {
  assert.match(renderText([row("booking.started", 10), row("booking.no_slots", 12)]), /Booking: no open times 12 120% of form starts/);
});

test("a page-view entry is still a real funnel", () => {
  const text = renderText([row("page.track", 4)]);
  assert.match(text, /Package tracking 4 page views/);
  assert.match(text, /Tracking: number looked up 0 0% of page views/);
});
