import type { Carrier } from "@prisma/client";

// Rough shipping ESTIMATES for the quote calculator. Pure functions, no IO.
// Nothing here is a carrier rate: the final price is confirmed at the counter.

export type CarrierPreference = "Any" | Carrier;

export interface EstimateInput {
  fromZip: string;
  destCountry: string; // ISO 3166-1 alpha-2
  destPostalCode: string; // required for US destinations
  weightLb: number;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  carrierPref: CarrierPreference;
}

export interface EstimateOption {
  carrier: Carrier;
  service: string;
  priceCents: number; // whole dollars, rounded up
  minDays: number;
  maxDays: number;
}

export type EstimateOutcome =
  | { ok: true; billableLb: number; destinationLabel: string; options: EstimateOption[] }
  | { ok: false; error: string };

export const LIMITS = { maxWeightLb: 150, maxSideIn: 108 } as const;

// ─── Rates — SAMPLE RATES: OWNER MUST CALIBRATE ─────────────────────────────
// Everything the owner needs to edit is in this section. Dollar amounts, USD.
//
// price = (base + perLb × (billable lb − 1)) × destination factor, then
//         × (1 + FUEL_PERCENT / 100) + HANDLING_DOLLARS, rounded UP to the dollar.

export const FUEL_PERCENT = 12;
export const HANDLING_DOLLARS = 3;

/** Heaviest package each carrier is offered for (USPS stops at 70 lb). */
export const MAX_BILLABLE_LB: Record<Carrier, number> = { FEDEX: 150, UPS: 150, USPS: 70, DHL: 150 };

/** Divisor for dimensional weight: length × width × height (inches) ÷ 139, domestic and international. */
export const DIM_DIVISOR = 139;

type Zone = "local" | "regional" | "national" | "remote";
type DomesticSpeed = "ground" | "twoDay" | "overnight";
type IntlSpeed = "economy" | "express";

/** `base` = first pound and `perLb` = each extra pound, both priced for the "national" zone. */
const DOMESTIC_RATES: ReadonlyArray<{ carrier: Carrier; service: string; speed: DomesticSpeed; base: number; perLb: number }> = [
  { carrier: "FEDEX", service: "Ground", speed: "ground", base: 14.5, perLb: 1.05 },
  { carrier: "UPS", service: "Ground", speed: "ground", base: 14.5, perLb: 1.05 },
  { carrier: "USPS", service: "Ground", speed: "ground", base: 9.5, perLb: 0.85 },
  { carrier: "FEDEX", service: "2-Day", speed: "twoDay", base: 32, perLb: 2.2 },
  { carrier: "UPS", service: "2-Day", speed: "twoDay", base: 33, perLb: 2.2 },
  { carrier: "USPS", service: "2-Day", speed: "twoDay", base: 13, perLb: 1.1 },
  { carrier: "FEDEX", service: "Overnight", speed: "overnight", base: 62, perLb: 3.6 },
  { carrier: "UPS", service: "Overnight", speed: "overnight", base: 64, perLb: 3.6 },
];

/** Multiplies the national price. */
const ZONES: Record<Zone, { label: string; factor: number }> = {
  local: { label: "Local (NY / NJ / CT)", factor: 0.7 },
  regional: { label: "Regional (Northeast & Mid-Atlantic)", factor: 0.85 },
  national: { label: "National (continental U.S.)", factor: 1 },
  remote: { label: "Alaska, Hawaii, Puerto Rico & territories", factor: 1.6 },
};

/** Business days [min, max] by speed and zone. */
const DOMESTIC_DAYS: Record<DomesticSpeed, Record<Zone, readonly [number, number]>> = {
  ground: { local: [1, 2], regional: [2, 3], national: [3, 6], remote: [6, 10] },
  twoDay: { local: [2, 2], regional: [2, 2], national: [2, 2], remote: [3, 4] },
  overnight: { local: [1, 1], regional: [1, 1], national: [1, 1], remote: [2, 3] },
};

/** `base` = first pound and `perLb` = each extra pound, both priced for a factor-1.0 region. */
const INTL_RATES: ReadonlyArray<{ carrier: Carrier; service: string; speed: IntlSpeed; base: number; perLb: number }> = [
  { carrier: "USPS", service: "International Economy", speed: "economy", base: 36, perLb: 3.4 },
  { carrier: "DHL", service: "International Economy", speed: "economy", base: 46, perLb: 4 },
  { carrier: "FEDEX", service: "International Economy", speed: "economy", base: 48, perLb: 4.2 },
  { carrier: "UPS", service: "International Economy", speed: "economy", base: 49, perLb: 4.2 },
  { carrier: "USPS", service: "International Express", speed: "express", base: 62, perLb: 5.2 },
  { carrier: "DHL", service: "International Express", speed: "express", base: 72, perLb: 5.5 },
  { carrier: "FEDEX", service: "International Express", speed: "express", base: 78, perLb: 5.8 },
  { carrier: "UPS", service: "International Express", speed: "express", base: 80, perLb: 5.8 },
];

type IntlRegion =
  | "canadaMexico"
  | "caribbean"
  | "centralAmerica"
  | "southAmerica"
  | "europe"
  | "westAfrica"
  | "restOfAfrica"
  | "asia"
  | "oceania";

/** `factor` multiplies the international price; `days` are business days [min, max] by speed. */
const INTL_REGIONS: Record<IntlRegion, { label: string; factor: number; days: Record<IntlSpeed, readonly [number, number]> }> = {
  canadaMexico: { label: "Canada & Mexico", factor: 0.7, days: { economy: [4, 8], express: [1, 3] } },
  caribbean: { label: "Caribbean", factor: 0.95, days: { economy: [6, 12], express: [2, 4] } },
  centralAmerica: { label: "Central America", factor: 0.95, days: { economy: [6, 12], express: [2, 4] } },
  southAmerica: { label: "South America", factor: 1.15, days: { economy: [7, 14], express: [2, 5] } },
  europe: { label: "Europe", factor: 1, days: { economy: [6, 12], express: [2, 4] } },
  westAfrica: { label: "West Africa", factor: 1.25, days: { economy: [8, 16], express: [3, 6] } },
  restOfAfrica: { label: "Africa (other)", factor: 1.35, days: { economy: [8, 18], express: [3, 7] } },
  asia: { label: "Asia & Middle East", factor: 1.15, days: { economy: [7, 14], express: [2, 5] } },
  oceania: { label: "Australia & New Zealand", factor: 1.2, days: { economy: [8, 16], express: [3, 6] } },
};

// ─── Countries ──────────────────────────────────────────────────────────────
// Add a country by adding a line. Countries under U.S. sanctions are left out on purpose.

export const COUNTRIES: ReadonlyArray<{ code: string; name: string; region: IntlRegion | "US" }> = [
  { code: "US", name: "United States", region: "US" },
  { code: "CA", name: "Canada", region: "canadaMexico" },
  { code: "MX", name: "Mexico", region: "canadaMexico" },
  { code: "BS", name: "Bahamas", region: "caribbean" },
  { code: "BB", name: "Barbados", region: "caribbean" },
  { code: "DO", name: "Dominican Republic", region: "caribbean" },
  { code: "HT", name: "Haiti", region: "caribbean" },
  { code: "JM", name: "Jamaica", region: "caribbean" },
  { code: "TT", name: "Trinidad and Tobago", region: "caribbean" },
  { code: "BZ", name: "Belize", region: "centralAmerica" },
  { code: "CR", name: "Costa Rica", region: "centralAmerica" },
  { code: "SV", name: "El Salvador", region: "centralAmerica" },
  { code: "GT", name: "Guatemala", region: "centralAmerica" },
  { code: "HN", name: "Honduras", region: "centralAmerica" },
  { code: "NI", name: "Nicaragua", region: "centralAmerica" },
  { code: "PA", name: "Panama", region: "centralAmerica" },
  { code: "AR", name: "Argentina", region: "southAmerica" },
  { code: "BO", name: "Bolivia", region: "southAmerica" },
  { code: "BR", name: "Brazil", region: "southAmerica" },
  { code: "CL", name: "Chile", region: "southAmerica" },
  { code: "CO", name: "Colombia", region: "southAmerica" },
  { code: "EC", name: "Ecuador", region: "southAmerica" },
  { code: "PE", name: "Peru", region: "southAmerica" },
  { code: "UY", name: "Uruguay", region: "southAmerica" },
  { code: "BE", name: "Belgium", region: "europe" },
  { code: "FR", name: "France", region: "europe" },
  { code: "DE", name: "Germany", region: "europe" },
  { code: "IE", name: "Ireland", region: "europe" },
  { code: "IT", name: "Italy", region: "europe" },
  { code: "NL", name: "Netherlands", region: "europe" },
  { code: "PL", name: "Poland", region: "europe" },
  { code: "PT", name: "Portugal", region: "europe" },
  { code: "ES", name: "Spain", region: "europe" },
  { code: "CH", name: "Switzerland", region: "europe" },
  { code: "GB", name: "United Kingdom", region: "europe" },
  { code: "BJ", name: "Benin", region: "westAfrica" },
  { code: "BF", name: "Burkina Faso", region: "westAfrica" },
  { code: "CI", name: "Côte d'Ivoire", region: "westAfrica" },
  { code: "GM", name: "Gambia", region: "westAfrica" },
  { code: "GH", name: "Ghana", region: "westAfrica" },
  { code: "GN", name: "Guinea", region: "westAfrica" },
  { code: "LR", name: "Liberia", region: "westAfrica" },
  { code: "ML", name: "Mali", region: "westAfrica" },
  { code: "MR", name: "Mauritania", region: "westAfrica" },
  { code: "NE", name: "Niger", region: "westAfrica" },
  { code: "NG", name: "Nigeria", region: "westAfrica" },
  { code: "SN", name: "Senegal", region: "westAfrica" },
  { code: "SL", name: "Sierra Leone", region: "westAfrica" },
  { code: "TG", name: "Togo", region: "westAfrica" },
  { code: "AO", name: "Angola", region: "restOfAfrica" },
  { code: "CM", name: "Cameroon", region: "restOfAfrica" },
  { code: "CD", name: "Congo (DR)", region: "restOfAfrica" },
  { code: "EG", name: "Egypt", region: "restOfAfrica" },
  { code: "ET", name: "Ethiopia", region: "restOfAfrica" },
  { code: "KE", name: "Kenya", region: "restOfAfrica" },
  { code: "MA", name: "Morocco", region: "restOfAfrica" },
  { code: "ZA", name: "South Africa", region: "restOfAfrica" },
  { code: "TZ", name: "Tanzania", region: "restOfAfrica" },
  { code: "TN", name: "Tunisia", region: "restOfAfrica" },
  { code: "UG", name: "Uganda", region: "restOfAfrica" },
  { code: "BD", name: "Bangladesh", region: "asia" },
  { code: "CN", name: "China", region: "asia" },
  { code: "IN", name: "India", region: "asia" },
  { code: "JP", name: "Japan", region: "asia" },
  { code: "KR", name: "South Korea", region: "asia" },
  { code: "PK", name: "Pakistan", region: "asia" },
  { code: "PH", name: "Philippines", region: "asia" },
  { code: "SA", name: "Saudi Arabia", region: "asia" },
  { code: "AE", name: "United Arab Emirates", region: "asia" },
  { code: "VN", name: "Vietnam", region: "asia" },
  { code: "AU", name: "Australia", region: "oceania" },
  { code: "NZ", name: "New Zealand", region: "oceania" },
];

// ─── Calculation ────────────────────────────────────────────────────────────

const ZIP_PATTERN = /^\d{5}$/;
const BRONX_ORIGIN_PATTERN = /^104\d{2}$/;

/** Billable weight in whole pounds: the larger of actual and dimensional weight, rounded up. */
export function billableWeightLb(weightLb: number, lengthIn: number, widthIn: number, heightIn: number): number {
  const dimensional = (lengthIn * widthIn * heightIn) / DIM_DIVISOR;
  return Math.ceil(Math.max(weightLb, dimensional));
}

function inRange(zip3: number, ...ranges: Array<readonly [number, number]>): boolean {
  return ranges.some(([lo, hi]) => zip3 >= lo && zip3 <= hi);
}

/** Zone of a U.S. destination ZIP, measured from the Bronx. Other origins are priced as "national". */
export function domesticZone(fromZip: string, destZip: string): Zone {
  if (!BRONX_ORIGIN_PATTERN.test(fromZip)) return "national";
  const zip3 = Number(destZip.slice(0, 3));
  if (inRange(zip3, [6, 9], [967, 969], [995, 999])) return "remote"; // PR/VI, HI/Guam, AK
  if (inRange(zip3, [60, 69], [70, 89], [100, 149])) return "local"; // CT, NJ, NY
  if (inRange(zip3, [10, 59], [150, 219])) return "regional"; // New England, PA, DE, DC, MD
  return "national";
}

function priceCents(base: number, perLb: number, billableLb: number, factor: number): number {
  const subtotal = (base + perLb * (billableLb - 1)) * factor;
  const withSurcharge = subtotal * (1 + FUEL_PERCENT / 100) + HANDLING_DOLLARS;
  return Math.ceil(withSurcharge) * 100;
}

function matchesPreference(carrier: Carrier, pref: CarrierPreference): boolean {
  return pref === "Any" || pref === carrier;
}

function validateInput(input: EstimateInput): string | null {
  const { weightLb, lengthIn, widthIn, heightIn } = input;
  if (![weightLb, lengthIn, widthIn, heightIn].every((n) => Number.isFinite(n) && n > 0)) {
    return "Enter the weight and the length, width and height of the package.";
  }
  if (weightLb > LIMITS.maxWeightLb) return `Packages over ${LIMITS.maxWeightLb} lb need a custom quote. Please contact us.`;
  if ([lengthIn, widthIn, heightIn].some((side) => side > LIMITS.maxSideIn)) {
    return `Each side must be ${LIMITS.maxSideIn} inches or less.`;
  }
  if (!ZIP_PATTERN.test(input.fromZip)) return "Enter a 5-digit ZIP code to ship from.";
  return null;
}

function countryRegion(code: string) {
  return COUNTRIES.find((c) => c.code === code)?.region;
}

function domesticOptions(input: EstimateInput, billableLb: number) {
  const zone = domesticZone(input.fromZip, input.destPostalCode);
  const options = DOMESTIC_RATES.map((rate) => ({
    carrier: rate.carrier,
    service: rate.service,
    priceCents: priceCents(rate.base, rate.perLb, billableLb, ZONES[zone].factor),
    minDays: DOMESTIC_DAYS[rate.speed][zone][0],
    maxDays: DOMESTIC_DAYS[rate.speed][zone][1],
  }));
  return { destinationLabel: ZONES[zone].label, options };
}

function internationalOptions(region: IntlRegion, billableLb: number) {
  const { label, factor, days } = INTL_REGIONS[region];
  const options = INTL_RATES.map((rate) => ({
    carrier: rate.carrier,
    service: rate.service,
    priceCents: priceCents(rate.base, rate.perLb, billableLb, factor),
    minDays: days[rate.speed][0],
    maxDays: days[rate.speed][1],
  }));
  return { destinationLabel: label, options };
}

/** Estimates per carrier and service, cheapest first. Always an ESTIMATE, never a carrier rate. */
export function estimateShipping(input: EstimateInput): EstimateOutcome {
  const invalid = validateInput(input);
  if (invalid) return { ok: false, error: invalid };

  const region = countryRegion(input.destCountry);
  if (!region) return { ok: false, error: "We can't estimate that country online. Please contact us for a quote." };
  if (region === "US" && !ZIP_PATTERN.test(input.destPostalCode)) {
    return { ok: false, error: "Enter the 5-digit destination ZIP code." };
  }

  const billableLb = billableWeightLb(input.weightLb, input.lengthIn, input.widthIn, input.heightIn);
  const { destinationLabel, options } =
    region === "US" ? domesticOptions(input, billableLb) : internationalOptions(region, billableLb);

  const offered = options
    .filter((o) => matchesPreference(o.carrier, input.carrierPref) && billableLb <= MAX_BILLABLE_LB[o.carrier])
    .sort((a, b) => a.priceCents - b.priceCents || a.minDays - b.minDays);

  if (offered.length === 0) {
    return { ok: false, error: "No online estimate for that carrier and size. Request an exact quote and we will check." };
  }
  return { ok: true, billableLb, destinationLabel, options: offered };
}

/** "2 business days" or "3–5 business days". */
export function formatDays(min: number, max: number): string {
  return min === max ? `${min} business day${min === 1 ? "" : "s"}` : `${min}–${max} business days`;
}
