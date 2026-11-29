// Appointment slot rules. Pure and importable from client components (no database access here).
// Times are stored in UTC; calendar math lives in business-time.ts.
import { addDaysISO, isValidDateISO, todayISO, zonedTimeToUtc } from "./business-time";
import { BUSINESS } from "./business";
import type { HoursRow } from "./business-profile";

export const BOOKING_WINDOW_DAYS = 60;

export type Slot = { time: string; startsAt: Date; endsAt: Date };

const MS_PER_MINUTE = 60_000;
const TIME_HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

function weekdayOf(dateISO: string): number {
  const [y, mo, d] = dateISO.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
}

// ─── Slots ─────────────────────────────────────────────────────────────────

function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return h * 60 + m;
}

function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function openHoursOn(hours: readonly HoursRow[], weekday: number) {
  for (const row of hours) {
    if ("closed" in row) continue;
    if ((row.days as readonly number[]).includes(weekday)) return row;
  }
  return null;
}

/** Every slot on the grid for that day, ignoring the clock. The last slot ends at closing time. `weeklyHours` comes from getBusiness(). */
export function slotsForDate(dateISO: string, weeklyHours: readonly HoursRow[]): Slot[] {
  const hours = isValidDateISO(dateISO) ? openHoursOn(weeklyHours, weekdayOf(dateISO)) : null;
  if (!hours) return [];
  const length = BUSINESS.appointmentMinutes;
  const slots: Slot[] = [];
  for (let start = minutesOf(hours.open); start + length <= minutesOf(hours.close); start += length) {
    const time = hhmm(start);
    const startsAt = zonedTimeToUtc(dateISO, time);
    slots.push({ time, startsAt, endsAt: new Date(startsAt.getTime() + length * MS_PER_MINUTE) });
  }
  return slots;
}

/** Earliest and latest calendar dates a visitor may book. */
export function bookingWindow(now: Date): { min: string; max: string } {
  const min = todayISO(now);
  return { min, max: addDaysISO(min, BOOKING_WINDOW_DAYS) };
}

/** Slots that are open for business, in the future and inside the booking window. */
export function bookableSlots(dateISO: string, now: Date, hours: readonly HoursRow[]): Slot[] {
  const { min, max } = bookingWindow(now);
  if (dateISO < min || dateISO > max) return [];
  return slotsForDate(dateISO, hours).filter((slot) => slot.startsAt.getTime() > now.getTime());
}

/** Bookable slots that still have room. `bookedByStart` maps a slot's start (epoch ms) to its non-cancelled bookings. */
export function openSlots(dateISO: string, now: Date, bookedByStart: ReadonlyMap<number, number>, hours: readonly HoursRow[]): Slot[] {
  return bookableSlots(dateISO, now, hours).filter(
    (slot) => (bookedByStart.get(slot.startsAt.getTime()) ?? 0) < BUSINESS.appointmentsPerSlot,
  );
}

/** The bookable slot starting at `time` on that date, or null if the business does not offer it. */
export function findBookableSlot(dateISO: string, time: string, now: Date, hours: readonly HoursRow[]): Slot | null {
  if (!TIME_HHMM.test(time)) return null;
  return bookableSlots(dateISO, now, hours).find((slot) => slot.time === time) ?? null;
}
