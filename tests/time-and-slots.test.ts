// Business hours are Monday–Saturday 9:00–19:00 New York time, 60-minute slots, 2 per slot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { businessYear, dayBoundsUtc, zonedTimeToUtc } from "../src/lib/business-time";
import { bookableSlots, findBookableSlot, openSlots, slotsForDate } from "../src/lib/appointments";
import { DEFAULT_PROFILE, deriveBusiness } from "../src/lib/business-profile";

const HOURS = deriveBusiness(DEFAULT_PROFILE).hours;

const HOUR = 3_600_000;

test("New York wall-clock time converts to UTC on both sides of daylight saving", () => {
  assert.equal(zonedTimeToUtc("2026-03-07", "09:00").toISOString(), "2026-03-07T14:00:00.000Z"); // EST
  assert.equal(zonedTimeToUtc("2026-03-09", "09:00").toISOString(), "2026-03-09T13:00:00.000Z"); // EDT
  assert.equal(zonedTimeToUtc("2026-10-31", "09:00").toISOString(), "2026-10-31T13:00:00.000Z"); // EDT
  assert.equal(zonedTimeToUtc("2026-11-02", "09:00").toISOString(), "2026-11-02T14:00:00.000Z"); // EST
});

test("DST change days are 23 and 25 hours long", () => {
  const spring = dayBoundsUtc("2026-03-08");
  const fall = dayBoundsUtc("2026-11-01");
  assert.equal(spring.end.getTime() - spring.start.getTime(), 23 * HOUR);
  assert.equal(fall.end.getTime() - fall.start.getTime(), 25 * HOUR);
});

test("New Year's Eve late evening still counts as the old year in New York", () => {
  assert.equal(businessYear(new Date("2027-01-01T04:30:00Z")), 2026);
  assert.equal(businessYear(new Date("2027-01-01T05:30:00Z")), 2027);
});

test("a weekday has ten one-hour slots, 9 AM to 6 PM, the last ending at 7 PM", () => {
  const slots = slotsForDate("2026-12-07", HOURS); // Monday
  assert.equal(slots.length, 10);
  assert.equal(slots[0]?.time, "09:00");
  assert.equal(slots.at(-1)?.time, "18:00");
  assert.equal(slots.at(-1)?.endsAt.toISOString(), "2026-12-08T00:00:00.000Z"); // 7 PM EST
});

test("Saturday is open, Sunday is closed", () => {
  assert.equal(slotsForDate("2026-12-05", HOURS).length, 10); // Saturday
  assert.equal(slotsForDate("2026-12-06", HOURS).length, 0); // Sunday
  assert.equal(slotsForDate("not-a-date", HOURS).length, 0);
});

test("past slots and dates beyond 60 days are not bookable", () => {
  const now = new Date("2026-12-07T17:30:00Z"); // 12:30 PM in New York
  const today = bookableSlots("2026-12-07", now, HOURS).map((s) => s.time);
  assert.ok(!today.includes("12:00"));
  assert.ok(today.includes("13:00"));
  assert.equal(bookableSlots("2027-02-05", now, HOURS).length, 10); // day 60
  assert.equal(bookableSlots("2027-02-06", now, HOURS).length, 0); // day 61
  assert.equal(findBookableSlot("2026-12-08", "9:00", now, HOURS), null); // malformed time
  assert.ok(findBookableSlot("2026-12-08", "09:00", now, HOURS));
});

test("a slot with two bookings is full", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const nine = zonedTimeToUtc("2026-12-08", "09:00").getTime();
  const open = openSlots("2026-12-08", now, new Map([[nine, 2]]), HOURS).map((s) => s.time);
  assert.ok(!open.includes("09:00"));
  assert.ok(openSlots("2026-12-08", now, new Map([[nine, 1]]), HOURS).some((s) => s.time === "09:00"));
});
