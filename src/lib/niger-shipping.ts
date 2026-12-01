import type { ShipmentDirection, ShipmentStatus } from "@prisma/client";
import type { Business, ShippingRates } from "./business-profile";

// The store's own US ⇄ Niger shipping: Bronx office ⇄ Niamey office. Pure and client-safe:
// the price calculator, staff forms, tracking page and tests share these rules.

export const MAX_WEIGHT_LB = 150;

export const DIRECTIONS: ReadonlyArray<ShipmentDirection> = ["US_TO_NIGER", "NIGER_TO_US"];

export const DIRECTION_LABEL: Record<ShipmentDirection, string> = {
  US_TO_NIGER: "United States → Niger",
  NIGER_TO_US: "Niger → United States",
};

export const SHIPMENT_STATUSES: ReadonlyArray<ShipmentStatus> = ["RECEIVED", "IN_TRANSIT", "ARRIVED", "READY_FOR_PICKUP", "DELIVERED", "EXCEPTION", "CANCELLED"];

/** The steps a package normally goes through, in order, for the progress bar. */
export const NORMAL_STEPS: ReadonlyArray<ShipmentStatus> = ["RECEIVED", "IN_TRANSIT", "ARRIVED", "READY_FOR_PICKUP", "DELIVERED"];

function rateFor(direction: ShipmentDirection, rates: ShippingRates) {
  return direction === "US_TO_NIGER" ? rates.usToNiger : rates.nigerToUs;
}

/** Price in cents: weight × price per pound, never below the minimum. Null for an impossible weight. */
export function shippingPriceCents(direction: ShipmentDirection, weightLb: number, rates: ShippingRates): number | null {
  if (!Number.isFinite(weightLb) || weightLb <= 0 || weightLb > MAX_WEIGHT_LB) return null;
  const rate = rateFor(direction, rates);
  const byWeight = Math.ceil(weightLb * Math.round(rate.perLb * 100));
  return Math.max(byWeight, Math.round(rate.minimum * 100));
}

export function rateSummary(direction: ShipmentDirection, rates: ShippingRates): { perLbCents: number; minimumCents: number } {
  const rate = rateFor(direction, rates);
  return { perLbCents: Math.round(rate.perLb * 100), minimumCents: Math.round(rate.minimum * 100) };
}

// ─── Tracking numbers ──────────────────────────────────────────────────────
// "DN" + 8 characters with no look-alikes (no 0/O, 1/I/L). About 8.5 × 10^11 combinations, so
// numbers can't be guessed in practice; the lookup is also rate limited.

const TRACKING_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const TRACKING_PATTERN = /^DN[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;

export function generateTrackingNumber(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = "DN";
  // Rejection sampling keeps every character equally likely.
  const limit = 256 - (256 % TRACKING_ALPHABET.length);
  while (out.length < 10) {
    for (const byte of random(16)) {
      if (byte < limit && out.length < 10) out += TRACKING_ALPHABET[byte % TRACKING_ALPHABET.length];
    }
  }
  return out;
}

/** Upper-cases and drops spaces and dashes, so "dn 7k4m-9qx2" matches "DN7K4M9QX2". */
export function normalizeTrackingNumber(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function isTrackingNumber(raw: string): boolean {
  return TRACKING_PATTERN.test(normalizeTrackingNumber(raw));
}

// ─── Status locations ──────────────────────────────────────────────────────

type Places = Pick<Business, "address" | "nigerOffice">;

/** Where the package is when it reaches a status, suggested to staff on each update. */
export function defaultLocation(status: ShipmentStatus, direction: ShipmentDirection, places: Places): string {
  const us = `${places.address.city}, ${places.address.state}`;
  const niger = `${places.nigerOffice.city}, Niger`;
  const [origin, destination] = direction === "US_TO_NIGER" ? [us, niger] : [niger, us];
  switch (status) {
    case "RECEIVED":
      return `Our office, ${origin}`;
    case "IN_TRANSIT":
      return direction === "US_TO_NIGER" ? "On the way to Niger" : "On the way to the United States";
    case "ARRIVED":
      return destination;
    case "READY_FOR_PICKUP":
    case "DELIVERED":
      return `Our office, ${destination}`;
    case "EXCEPTION":
    case "CANCELLED":
      return origin;
  }
}

/** The office where the recipient collects the package. */
export function pickupOffice(direction: ShipmentDirection, business: Pick<Business, "fullAddress" | "nigerOfficeAddress">): string {
  return direction === "US_TO_NIGER" ? business.nigerOfficeAddress : business.fullAddress;
}
