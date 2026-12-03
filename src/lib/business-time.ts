// Business calendar: every "day", "month" and "year" in this app is the New York wall clock,
// whatever the server's own time zone is. Safe to import from client components.
import { BUSINESS } from "./business";

export const BUSINESS_TZ: string = BUSINESS.timeZone;

const MS_PER_MINUTE = 60_000;
const DATE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

// ─── Calendar dates ("YYYY-MM-DD") ─────────────────────────────────────────

export function isValidDateISO(value: string): boolean {
  const m = DATE_ISO.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, mo, d] = dateISO.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, mo - 1, d + days)).toISOString().slice(0, 10);
}

// ─── Time zones ────────────────────────────────────────────────────────────

function zonedParts(instant: Date, timeZone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  return Object.fromEntries(parts.filter((p) => p.type !== "literal").map((p) => [p.type, Number(p.value)]));
}

/** Minutes the zone is ahead of UTC at this instant (negative for New York). */
function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone) as Record<"year" | "month" | "day" | "hour" | "minute" | "second", number>;
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return (wallAsUtc - Math.floor(instant.getTime() / 1000) * 1000) / MS_PER_MINUTE;
}

/**
 * The UTC instant at which the wall clock in `timeZone` reads `dateISO` `time` ("HH:MM").
 * Applies the offset twice so a wall time near a DST change resolves with the offset in force
 * at the result. A skipped wall time (spring forward, e.g. 02:30 on 2026-03-08) resolves to the same
 * elapsed time using the pre-change offset (01:30 EST); an ambiguous one (fall back) resolves to the earlier occurrence.
 */
export function zonedTimeToUtc(dateISO: string, time: string, timeZone: string = BUSINESS_TZ): Date {
  const [y, mo, d] = dateISO.split("-").map(Number) as [number, number, number];
  const [h, mi] = time.split(":").map(Number) as [number, number];
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi);
  const firstGuess = new Date(wallAsUtc - zoneOffsetMinutes(new Date(wallAsUtc), timeZone) * MS_PER_MINUTE);
  return new Date(wallAsUtc - zoneOffsetMinutes(firstGuess, timeZone) * MS_PER_MINUTE);
}

/** Minutes after midnight on the business wall clock at this instant (so 3:30 AM reads 210, not the UTC time). */
export function businessMinutesOfDay(instant: Date, timeZone: string = BUSINESS_TZ): number {
  const p = zonedParts(instant, timeZone) as Record<"hour" | "minute", number>;
  return p.hour * 60 + p.minute;
}

// ─── Today, year, ranges ───────────────────────────────────────────────────

/** Today's calendar date on the business's wall clock. */
export function todayISO(now: Date = new Date(), timeZone: string = BUSINESS_TZ): string {
  const p = zonedParts(now, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** The calendar year on the business's wall clock (Dec 31 23:30 in New York is still that year). */
export function businessYear(now: Date = new Date()): number {
  return Number(todayISO(now).slice(0, 4));
}

/** [start, end) of a business-zone calendar day as UTC instants. */
export function dayBoundsUtc(dateISO: string): { start: Date; end: Date } {
  return {
    start: zonedTimeToUtc(dateISO, "00:00"),
    end: zonedTimeToUtc(addDaysISO(dateISO, 1), "00:00"),
  };
}

/**
 * Half-open range [from 00:00, day-after-to 00:00) in business time, shaped for a Prisma date filter.
 * A missing or malformed bound is left open.
 */
export function businessDayRange(fromISO?: string, toISO?: string): { gte?: Date; lt?: Date } {
  const range: { gte?: Date; lt?: Date } = {};
  if (fromISO && isValidDateISO(fromISO)) range.gte = dayBoundsUtc(fromISO).start;
  if (toISO && isValidDateISO(toISO)) range.lt = dayBoundsUtc(toISO).end;
  return range;
}

/** Midnight at the start of the current business-zone month, as a UTC instant. */
export function monthStartUtc(now: Date = new Date()): Date {
  return zonedTimeToUtc(`${todayISO(now).slice(0, 7)}-01`, "00:00");
}

// ─── Formatting ────────────────────────────────────────────────────────────

const dateFormat = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TZ, dateStyle: "medium" });
const dateTimeFormat = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TZ, dateStyle: "medium", timeStyle: "short" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TZ, hour: "numeric", minute: "2-digit" });
const monthFormat = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TZ, month: "long", year: "numeric" });

/** "Nov 27, 2026" */
export const formatBusinessDate = (d: Date): string => dateFormat.format(d);
/** "Nov 27, 2026" for a calendar date ("YYYY-MM-DD") on the business wall clock. */
export const formatBusinessDateISO = (dateISO: string): string => dateFormat.format(zonedTimeToUtc(dateISO, "12:00"));
/** "Nov 27, 2026, 3:30 PM" */
export const formatBusinessDateTime = (d: Date): string => dateTimeFormat.format(d);
/** "3:30 PM" */
export const formatBusinessTime = (d: Date): string => timeFormat.format(d);
/** "November 2026" */
export const formatBusinessMonth = (d: Date): string => monthFormat.format(d);
