// Business hours are Monday–Saturday 9:00–19:00 New York time. Slot length, room per slot and the
// daily cap come from APPOINTMENTS in business.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { businessMinutesOfDay, businessYear, dayBoundsUtc, zonedTimeToUtc } from "../src/lib/business-time";
import {
  appointmentMinutes,
  bookableSlots,
  confirmationCoversReminder,
  findBookableSlot,
  isClosedDate,
  nextOpenDate,
  openSlots,
  slotsForDate,
  type BookedRange,
  type ScheduleContext,
} from "../src/lib/appointments";
import { APPOINTMENTS } from "../src/lib/business";
import { isOfficeOpen } from "../src/lib/chat-rules";
import { DEFAULT_PROFILE, deriveBusiness } from "../src/lib/business-profile";

const HOURS = deriveBusiness(DEFAULT_PROFILE).hours;
const schedule = (closedDates: string[] = []): ScheduleContext => ({ hours: HOURS, closedDates });
const range = (dateISO: string, time: string, minutes: number): BookedRange => {
  const startsAt = zonedTimeToUtc(dateISO, time);
  return { startsAt, endsAt: new Date(startsAt.getTime() + minutes * 60_000) };
};

const HOUR = 3_600_000;
const NOW = new Date("2026-12-01T12:00:00Z"); // 7:00 AM in New York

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

test("each service gets slots spaced by its own length", () => {
  assert.equal(appointmentMinutes("TAX_CONSULTATION"), 30);
  assert.equal(appointmentMinutes("TAX_FILING"), 60);
  assert.equal(appointmentMinutes("BUSINESS_TAX"), 90);

  const consultations = slotsForDate("2026-12-07", schedule(), "TAX_CONSULTATION"); // Monday
  assert.equal(consultations.length, 20);
  assert.equal(consultations[0]?.time, "09:00");
  assert.equal(consultations.at(-1)?.time, "18:30");
  const lastConsultation = consultations.at(-1)!;
  assert.equal(lastConsultation.endsAt.getTime() - lastConsultation.startsAt.getTime(), 30 * 60_000);
  assert.equal(lastConsultation.endsAt.toISOString(), "2026-12-08T00:00:00.000Z"); // 7 PM EST

  const business = slotsForDate("2026-12-07", schedule(), "BUSINESS_TAX");
  assert.deepEqual(
    business.map((s) => s.time),
    ["09:00", "10:30", "12:00", "13:30", "15:00", "16:30"],
  );
  assert.equal(business.at(-1)?.endsAt.toISOString(), "2026-12-07T23:00:00.000Z"); // 6 PM EST
});

test("a weekday has ten one-hour filing slots, 9 AM to 6 PM, the last ending at 7 PM", () => {
  const slots = slotsForDate("2026-12-07", schedule(), "TAX_FILING");
  assert.equal(slots.length, 10);
  assert.equal(slots[0]?.time, "09:00");
  assert.equal(slots.at(-1)?.time, "18:00");
  assert.equal(slots.at(-1)?.endsAt.toISOString(), "2026-12-08T00:00:00.000Z");
});

test("Saturday is open, Sunday is closed and a malformed date has no slots", () => {
  assert.equal(slotsForDate("2026-12-05", schedule(), "TAX_FILING").length, 10); // Saturday
  assert.equal(slotsForDate("2026-12-06", schedule(), "TAX_FILING").length, 0); // Sunday
  assert.equal(slotsForDate("not-a-date", schedule(), "TAX_FILING").length, 0);
});

test("a closed day offers nothing even when the weekday is normally open", () => {
  const closed = schedule(["2026-12-08"]);
  assert.equal(isClosedDate("2026-12-08", closed.closedDates), true);
  assert.equal(slotsForDate("2026-12-08", closed, "TAX_FILING").length, 0);
  assert.equal(bookableSlots("2026-12-08", NOW, closed, "TAX_FILING").length, 0);
  assert.equal(openSlots("2026-12-08", NOW, closed, "TAX_FILING", []).length, 0);
  assert.equal(findBookableSlot("2026-12-08", "09:00", NOW, closed, "TAX_FILING"), null);
  // The day before and after are unaffected.
  assert.equal(slotsForDate("2026-12-09", closed, "TAX_FILING").length, 10);
  assert.equal(slotsForDate("2026-12-07", closed, "TAX_FILING").length, 10);
});

test("past slots and dates beyond 60 days are not bookable", () => {
  const now = new Date("2026-12-07T17:30:00Z"); // 12:30 PM in New York
  const today = bookableSlots("2026-12-07", now, schedule(), "TAX_FILING").map((s) => s.time);
  assert.ok(!today.includes("12:00"));
  assert.ok(today.includes("13:00"));
  assert.equal(bookableSlots("2027-02-05", now, schedule(), "TAX_FILING").length, 10); // day 60
  assert.equal(bookableSlots("2027-02-06", now, schedule(), "TAX_FILING").length, 0); // day 61
  assert.equal(findBookableSlot("2026-12-08", "9:00", now, schedule(), "TAX_FILING"), null); // malformed time
  assert.ok(findBookableSlot("2026-12-08", "09:00", now, schedule(), "TAX_FILING"));
});

test("a slot with as many bookings as the service allows is full", () => {
  const nine = range("2026-12-08", "09:00", 60);
  const taken = openSlots("2026-12-08", NOW, schedule(), "TAX_FILING", [nine, nine]).map((s) => s.time);
  assert.ok(!taken.includes("09:00"));
  const oneLeft = openSlots("2026-12-08", NOW, schedule(), "TAX_FILING", [nine]).map((s) => s.time);
  assert.ok(oneLeft.includes("09:00"));
});

test("room is counted by overlap, so a longer appointment blocks the slots inside it", () => {
  // One 90-minute business appointment at 9:00 is all that service allows at once.
  const booked = [range("2026-12-08", "09:00", 90)];
  const open = openSlots("2026-12-08", NOW, schedule(), "BUSINESS_TAX", booked).map((s) => s.time);
  assert.ok(!open.includes("09:00"));
  assert.ok(open.includes("10:30")); // starts as the 90-minute appointment ends

  // A 60-minute filing that starts inside a would-be 90-minute slot blocks it too.
  const filing = [range("2026-12-08", "09:00", 60)];
  assert.ok(!openSlots("2026-12-08", NOW, schedule(), "BUSINESS_TAX", filing).some((s) => s.time === "09:00"));
});

test("a day at the daily limit offers no more times", () => {
  const full = Array.from({ length: APPOINTMENTS.perDay }, () => range("2026-12-08", "09:00", 60));
  assert.equal(openSlots("2026-12-08", NOW, schedule(), "TAX_CONSULTATION", full).length, 0);
  assert.ok(openSlots("2026-12-08", NOW, schedule(), "TAX_CONSULTATION", full.slice(1)).length > 0);
});

// ─── Daylight saving: the grid must not invent or repeat an hour ───────────

const EARLY: ScheduleContext = {
  hours: [{ label: "Every day", days: [0, 1, 2, 3, 4, 5, 6], open: "00:00", close: "06:00" }],
  closedDates: [],
};

test("spring forward: 2 AM does not exist, so it is not sold twice", () => {
  const slots = slotsForDate("2026-03-08", EARLY, "TAX_FILING"); // Sunday, clocks jump 2 → 3
  assert.deepEqual(
    slots.map((s) => s.time),
    ["00:00", "01:00", "03:00", "04:00", "05:00"],
  );
  assert.equal(slots[1]?.startsAt.toISOString(), "2026-03-08T06:00:00.000Z"); // 1 AM EST
  assert.equal(slots[2]?.startsAt.toISOString(), "2026-03-08T07:00:00.000Z"); // 3 AM EDT
  assert.equal(slots[1]?.endsAt.getTime(), slots[2]?.startsAt.getTime()); // back-to-back, no gap and no repeat
  assert.equal(new Set(slots.map((s) => s.startsAt.getTime())).size, slots.length);
});

test("fall back: the repeated hour is offered once, and the grid stays unique", () => {
  const slots = slotsForDate("2026-11-01", EARLY, "TAX_FILING"); // Sunday, clocks go back 2 → 1
  assert.deepEqual(
    slots.map((s) => s.time),
    ["00:00", "01:00", "02:00", "03:00", "04:00", "05:00"],
  );
  assert.equal(new Set(slots.map((s) => s.startsAt.getTime())).size, slots.length);
  assert.equal(slots[1]?.startsAt.toISOString(), "2026-11-01T05:00:00.000Z"); // 1 AM EDT, the first pass
  assert.equal(slots[2]?.startsAt.toISOString(), "2026-11-01T07:00:00.000Z"); // 2 AM EST
});

test("the 9 AM slot keeps the right UTC offset either side of both changes", () => {
  const at = (dateISO: string) => slotsForDate(dateISO, schedule(), "TAX_FILING")[0]?.startsAt.toISOString();
  assert.equal(at("2026-03-06"), "2026-03-06T14:00:00.000Z"); // Friday, EST
  assert.equal(at("2026-03-09"), "2026-03-09T13:00:00.000Z"); // Monday, EDT
  assert.equal(at("2026-10-30"), "2026-10-30T13:00:00.000Z"); // Friday, EDT
  assert.equal(at("2026-11-02"), "2026-11-02T14:00:00.000Z"); // Monday, EST
  assert.equal(businessMinutesOfDay(zonedTimeToUtc("2026-03-09", "09:00")), 9 * 60);
});

test("the booking flow skips closed days and closed weekdays", () => {
  const closed = schedule(["2026-12-07", "2026-12-08"]); // Monday and Tuesday marked as holidays
  assert.equal(nextOpenDate("2026-12-06", NOW, closed, "TAX_FILING"), "2026-12-09"); // Sunday → Wednesday
  assert.equal(nextOpenDate("2026-12-05", NOW, closed, "TAX_FILING"), "2026-12-05"); // already open
  // A closed day never leaks into an open weekday.
  assert.equal(nextOpenDate("2026-12-07", NOW, schedule(), "TAX_FILING"), "2026-12-07");
});

test("a day whose times have all passed is skipped for the next morning", () => {
  const evening = new Date("2026-12-07T23:45:00Z"); // Monday 6:45 PM in New York, last slot at 6 PM is gone
  assert.equal(nextOpenDate("2026-12-07", evening, schedule(), "TAX_FILING"), "2026-12-08");
  // The start of the window is today, so an earlier date still looks from today.
  assert.equal(nextOpenDate("2026-11-01", evening, schedule(), "TAX_FILING"), "2026-12-08");
});

test("no open day in the whole window gives no date", () => {
  const alwaysClosed: ScheduleContext = { hours: [{ label: "Every day", days: [0, 1, 2, 3, 4, 5, 6], closed: true }], closedDates: [] };
  assert.equal(nextOpenDate("2026-12-01", NOW, alwaysClosed, "TAX_FILING"), null);
});

test("a booking inside the reminder lead is already covered by its confirmation", () => {
  const inHours = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
  // The cron reminds day-before bookings; one made inside that window has the confirmation instead.
  assert.equal(confirmationCoversReminder(inHours(23), NOW), true);
  assert.equal(confirmationCoversReminder(inHours(APPOINTMENTS.reminderLeadHours), NOW), true);
  assert.equal(confirmationCoversReminder(inHours(APPOINTMENTS.reminderLeadHours + 1), NOW), false);
});

test("the office counts as closed on a closed day, even inside opening hours", () => {
  const tenMonday = new Date("2026-12-07T15:00:00Z"); // Monday 10 AM in New York
  assert.equal(isOfficeOpen(DEFAULT_PROFILE.weeklyHours, "America/New_York", tenMonday), true);
  assert.equal(isOfficeOpen(DEFAULT_PROFILE.weeklyHours, "America/New_York", tenMonday, ["2026-12-07"]), false);
});
