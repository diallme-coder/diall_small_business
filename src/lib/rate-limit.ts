import "server-only";
import { headers } from "next/headers";

// Best-effort, per-instance limiter for public forms (contact, quote, booking, newsletter).
// On multi-instance hosting, swap for a shared store (e.g. Upstash Redis) before heavy traffic.

const MAX_TRACKED_KEYS = 10_000;

type Entry = { hits: number[]; expiresAt: number };

// A Map iterates in insertion order and every touch re-inserts its key, so the front holds the least recently used keys.
const entries = new Map<string, Entry>();

/**
 * The caller's address. `x-real-ip` is set by Vercel and most proxies. `x-forwarded-for` can carry
 * client-supplied entries at the front, so only its last entry (appended by our own proxy) is trusted.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = h.get("x-forwarded-for")?.split(",");
  return forwarded?.at(-1)?.trim() || "unknown";
}

function dropStaleEntries(now: number): void {
  for (const [key, entry] of entries) {
    if (entry.expiresAt > now) break;
    entries.delete(key);
  }
  for (const key of entries.keys()) {
    if (entries.size <= MAX_TRACKED_KEYS) break;
    entries.delete(key);
  }
}

/** Records this request and returns true when the caller is over `limit` requests in `windowMs` for this bucket. */
export async function recordHitAndCheckLimit(bucket: string, limit = 5, windowMs = 10 * 60 * 1000): Promise<boolean> {
  const key = `${bucket}:${await clientIp()}`;
  const now = Date.now();
  const recent = (entries.get(key)?.hits ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  entries.delete(key);
  entries.set(key, { hits: recent, expiresAt: now + windowMs });
  dropStaleEntries(now);
  return recent.length > limit;
}
