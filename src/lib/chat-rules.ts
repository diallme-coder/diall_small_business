// Live chat rules shared by the browser and the server. Client-safe.
import type { BusinessProfile } from "./business-profile";
import { todayISO } from "./business-time";
import { containsCardLike, containsSsnLike } from "./sensitive-data";

export const MAX_CHAT_MESSAGE = 2000;
export const CHAT_POLL_OPEN_MS = 3000;
export const CHAT_POLL_IDLE_MS = 30000;

/** How long staff can let a user send files for. */
export const UPLOAD_WINDOWS = [
  { minutes: 15, label: "15 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 24 * 60, label: "24 hours" },
] as const;
export const UPLOAD_WINDOW_MINUTES: ReadonlyArray<number> = UPLOAD_WINDOWS.map((w) => w.minutes);

/** Why a chat message cannot be sent, or null. */
export function chatMessageProblem(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return "Type a message.";
  if (trimmed.length > MAX_CHAT_MESSAGE) return `Messages can be up to ${MAX_CHAT_MESSAGE} characters.`;
  if (containsSsnLike(trimmed) || containsCardLike(trimmed)) {
    return "For your safety, please don't type Social Security, ITIN, card or bank numbers in the chat. Ask us to allow file uploads and send the document instead.";
  }
  return null;
}

export function uploadsAllowed(until: Date | string | null | undefined, now: Date = new Date()): boolean {
  return until != null && new Date(until).getTime() > now.getTime();
}

/** Whether the office is open at `now`, using the saved weekly hours, closed days and business time zone. */
export function isOfficeOpen(
  weeklyHours: BusinessProfile["weeklyHours"],
  timeZone: string,
  now: Date = new Date(),
  closedDates: readonly string[] = [],
): boolean {
  if (closedDates.includes(todayISO(now, timeZone))) return false;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const day = weeklyHours[weekday];
  if (!day || day.closed) return false;
  const time = `${get("hour")}:${get("minute")}`;
  return time >= day.open && time < day.close;
}
