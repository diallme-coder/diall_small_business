import type { Carrier } from "@prisma/client";

// Tracking without a carrier API: detect the carrier from the number's format and
// link to the carrier's own public tracking page. Detection is a best guess; the
// user can always pick the carrier themselves.

export const CARRIERS: ReadonlyArray<{ id: Carrier; name: string }> = [
  { id: "FEDEX", name: "FedEx" },
  { id: "UPS", name: "UPS" },
  { id: "USPS", name: "USPS" },
  { id: "DHL", name: "DHL" },
];

export function normalizeTrackingNumber(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function detectCarrier(raw: string): Carrier | null {
  const n = normalizeTrackingNumber(raw);
  if (/^1Z[0-9A-Z]{16}$/.test(n)) return "UPS";
  if (/^(94|93|92|95)\d{20}$/.test(n) || /^[A-Z]{2}\d{9}US$/.test(n)) return "USPS";
  if (/^\d{10}$/.test(n) || /^JJD\d{10,}$/.test(n) || /^[A-Z]{3}\d{7}$/.test(n)) return "DHL";
  if (/^\d{12}$/.test(n) || /^\d{15}$/.test(n) || /^\d{20}$/.test(n)) return "FEDEX";
  return null;
}

export function trackingUrl(carrier: Carrier, raw: string): string {
  const n = encodeURIComponent(normalizeTrackingNumber(raw));
  switch (carrier) {
    case "FEDEX":
      return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    case "UPS":
      return `https://www.ups.com/track?tracknum=${n}`;
    case "USPS":
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
    case "DHL":
      return `https://www.dhl.com/us-en/home/tracking/tracking-express.html?tracking-id=${n}`;
  }
}

export function carrierName(carrier: Carrier): string {
  return CARRIERS.find((c) => c.id === carrier)?.name ?? carrier;
}
