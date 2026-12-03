import { z } from "zod";
import { isValidDateISO } from "./business-time";

// The business details staff edit in Admin → Business settings. Pure and client-safe: the admin form,
// the server loader (business-settings.ts) and tests share these rules. Fixed facts (compliance
// switches, booking rules, languages) stay in business.ts.

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Display and editing order: the week starts on Monday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Every listed "starting at" price, in the order the site shows them. Labels are shared by the site and the admin form. */
/** Services the admin can switch on and off. Off means hidden from the public site and refused by its forms; staff pages keep working. */
export const SERVICE_KEYS = ["individualTax", "businessTax", "itin", "bookkeeping", "notary", "moneyTransfer", "shipping", "printing", "liveChat"] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];
export const SERVICE_LABELS: Record<ServiceKey, string> = {
  individualTax: "Personal tax preparation",
  businessTax: "Business tax preparation",
  itin: "ITIN application help",
  bookkeeping: "Bookkeeping",
  notary: "Notary public",
  moneyTransfer: "Money transfer",
  shipping: "Shipping: United States ⇄ Niger",
  printing: "Printing, copies and scanning",
  liveChat: "Live chat on the website",
};
export type ServiceSwitches = Record<ServiceKey, boolean>;

/** True when any tax or bookkeeping service is on: booking, uploads and the refund estimator depend on it. */
export const anyTaxService = (s: ServiceSwitches): boolean => s.individualTax || s.businessTax || s.itin || s.bookkeeping;

/** Appointment types the public may book while these services are on. */
export function bookableServices(s: ServiceSwitches): Array<"TAX_CONSULTATION" | "TAX_FILING" | "BUSINESS_TAX"> {
  return [
    ...(anyTaxService(s) ? (["TAX_CONSULTATION"] as const) : []),
    ...(s.individualTax || s.itin ? (["TAX_FILING"] as const) : []),
    ...(s.businessTax || s.bookkeeping ? (["BUSINESS_TAX"] as const) : []),
  ];
}

export const PRICE_FIELDS = [
  { group: "individual", key: "w2", label: "W-2 Filing" },
  { group: "individual", key: "form1099", label: "1099 Filing" },
  { group: "individual", key: "refundAssistance", label: "Tax Refund Assistance" },
  { group: "individual", key: "efile", label: "E-file Services" },
  { group: "business", key: "llc", label: "LLC Returns" },
  { group: "business", key: "soleProprietor", label: "Sole Proprietor Taxes" },
  { group: "business", key: "corporate", label: "Corporate Returns" },
  { group: "itin", key: "application", label: "ITIN Application" },
  { group: "itin", key: "renewal", label: "ITIN Renewal" },
  { group: "bookkeeping", key: "monthly", label: "Monthly Bookkeeping" },
  { group: "bookkeeping", key: "reports", label: "Financial Reports" },
] as const;

export const PRICE_GROUP_TITLES = {
  individual: "Individual Tax Filing",
  business: "Business Tax Filing",
  itin: "ITIN Services",
  bookkeeping: "Bookkeeping",
} as const;

export const MAX_PROMOTIONS = 5;
export const MAX_CLOSED_DATES = 60;

const TIME_HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const text = (label: string, max: number) =>
  z.string({ error: `Enter ${label}.` }).trim().min(1, `Enter ${label}.`).max(max, `Use ${max} characters or fewer.`);

/** US phone digits without the leading 1, or null. */
export function usPhoneDigits(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(local) ? local : null;
}

export function formatUsPhone(digits10: string): string {
  return `(${digits10.slice(0, 3)}) ${digits10.slice(3, 6)}-${digits10.slice(6)}`;
}

const usPhone = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => usPhoneDigits(v) !== null, `Enter ${label} as a 10-digit US number.`)
    .transform((v) => formatUsPhone(usPhoneDigits(v)!));

/** WhatsApp number in international form, digits only. A 10-digit number is taken as US. */
const whatsappNumber = z
  .string()
  .trim()
  .transform((v) => {
    const digits = v.replace(/\D/g, "");
    return digits.length === 10 ? `1${digits}` : digits;
  })
  .refine((v) => /^[1-9]\d{9,14}$/.test(v), "Enter the WhatsApp number with its country code, for example 1 718 555 0142.");

const dayHours = z
  .object({
    closed: z.boolean(),
    open: z.string().regex(TIME_HHMM, "Use a time like 09:00."),
    close: z.string().regex(TIME_HHMM, "Use a time like 19:00."),
  })
  .refine((d) => d.closed || d.open < d.close, { message: "Closing time must be after opening time.", path: ["close"] });

/** A phone number in any country's format, kept as typed. */
const intlPhone = (label: string) =>
  z
    .string()
    .trim()
    .max(30, "Use 30 characters or fewer.")
    .refine((v) => /^\+?[0-9 ().-]+$/.test(v) && v.replace(/\D/g, "").length >= 8 && v.replace(/\D/g, "").length <= 15, `Enter ${label} with its country code, for example +227 20 12 34 56.`);

/** Dollars and cents, stored rounded to the cent. */
const rate = (label: string) =>
  z
    .number({ error: `Enter ${label}.` })
    .min(0, "Use 0 or more.")
    .max(10_000, "That amount looks too high.")
    .transform((v) => Math.round(v * 100) / 100);

const shippingRate = z.object({ perLb: rate("the price per pound"), minimum: rate("the minimum charge") });

const price = z.number({ error: "Enter a price in whole dollars." }).int("Use whole dollars.").min(0, "Use 0 or more.").max(100_000, "That price looks too high.");

/** A date the admin may leave empty, meaning that side of the range is open. */
const optionalDate = z.union([z.literal(""), z.string().refine(isValidDateISO, "Choose a valid date.")]);

/**
 * A promotion shows only between its start and end dates (both included), so a seasonal offer stops
 * advertising itself. An empty end date keeps it showing until staff remove it or set one.
 */
const promotion = z
  .object({
    title: text("a promotion title", 60),
    text: text("the promotion text", 200),
    startsOn: optionalDate.default(""),
    endsOn: optionalDate.default(""),
  })
  .refine((p) => p.startsOn === "" || p.endsOn === "" || p.startsOn <= p.endsOn, {
    message: "The end date must be on or after the start date.",
    path: ["endsOn"],
  });

export const profileSchema = z.object({
  name: text("the business name", 80),
  legalName: text("the legal business name", 120),
  phone: usPhone("the phone number"),
  whatsapp: whatsappNumber,
  email: z.email("Enter a valid email address.").max(200),
  address: z.object({
    line1: text("the street address", 120),
    city: text("the city", 60),
    state: z.string().trim().regex(/^[A-Za-z]{2}$/, "Use the 2-letter state code.").transform((v) => v.toUpperCase()),
    zip: z.string().trim().regex(/^\d{5}$/, "Enter a 5-digit ZIP code."),
  }),
  googleReviewsUrl: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Use a full https:// link, or leave it empty." }).max(300)]),
  /** Indexed by weekday: 0 = Sunday … 6 = Saturday. */
  weeklyHours: z.array(dayHours).length(7),
  /** Holidays and other days the whole office is closed ("YYYY-MM-DD"): online booking skips them. */
  closedDates: z
    .array(z.string().refine(isValidDateISO, "Choose a valid date."))
    .max(MAX_CLOSED_DATES, `Keep at most ${MAX_CLOSED_DATES} closed days.`)
    .transform((dates) => [...new Set(dates)].sort()),
  prices: z.object({
    individual: z.object({ w2: price, form1099: price, refundAssistance: price, efile: price }),
    business: z.object({ llc: price, soleProprietor: price, corporate: price }),
    itin: z.object({ application: price, renewal: price }),
    bookkeeping: z.object({ monthly: price, reports: price }),
  }),
  promotions: z.array(promotion).max(MAX_PROMOTIONS, `Show at most ${MAX_PROMOTIONS} promotions.`),
  /** The Niamey office: packages to Niger are picked up here; packages to the US are dropped off here. */
  nigerOffice: z.object({
    line1: text("the Niamey office address", 120),
    city: text("the city", 60),
    phone: intlPhone("the Niamey office phone"),
  }),
  /** US ⇄ Niger prices in dollars: price per pound with a minimum charge, for each direction. */
  shippingRates: z.object({ usToNiger: shippingRate, nigerToUs: shippingRate }),
  services: z.object({
    individualTax: z.boolean(),
    businessTax: z.boolean(),
    itin: z.boolean(),
    bookkeeping: z.boolean(),
    notary: z.boolean(),
    moneyTransfer: z.boolean(),
    shipping: z.boolean(),
    printing: z.boolean(),
    liveChat: z.boolean(),
  }) satisfies z.ZodType<ServiceSwitches>,
  /** Master switch for shipping status emails; staff still choose per update. */
  shippingEmails: z.boolean(),
  /** Staff tool: the Workplace (filling out PDF forms). Off hides it and refuses its pages and actions; saved forms are kept. */
  workplace: z.boolean(),
  /** While true the site shows "sample information" notices and marks prices as samples. */
  isSample: z.boolean(),
});

export type BusinessProfile = z.output<typeof profileSchema>;
export type BusinessPrices = BusinessProfile["prices"];
export type ShippingRates = BusinessProfile["shippingRates"];
export type Promotion = BusinessProfile["promotions"][number];

/** True when the promotion runs on that business date. An empty start or end leaves that side open. */
export function isPromotionActive(promotion: Promotion, dateISO: string): boolean {
  return (promotion.startsOn === "" || dateISO >= promotion.startsOn) && (promotion.endsOn === "" || dateISO <= promotion.endsOn);
}

/** The promotions to show on that business date, in saved order. */
export function activePromotions(promotions: readonly Promotion[], dateISO: string): Promotion[] {
  return promotions.filter((promotion) => isPromotionActive(promotion, dateISO));
}

const open = (o: string, c: string) => ({ closed: false, open: o, close: c });
const closed = { closed: true, open: "09:00", close: "17:00" };

/** What the site shows until staff save their own details. */
export const DEFAULT_PROFILE: BusinessProfile = {
  name: "Diall Tax & Ship Center",
  legalName: "Diall Tax & Ship Center LLC",
  phone: "(718) 555-0142",
  whatsapp: "17185550142",
  email: "hello@example.com",
  address: { line1: "1234 Grand Concourse", city: "Bronx", state: "NY", zip: "10451" },
  googleReviewsUrl: "",
  weeklyHours: [closed, open("09:00", "19:00"), open("09:00", "19:00"), open("09:00", "19:00"), open("09:00", "19:00"), open("09:00", "19:00"), open("09:00", "19:00")],
  closedDates: [],
  prices: {
    individual: { w2: 95, form1099: 125, refundAssistance: 0, efile: 25 },
    business: { llc: 350, soleProprietor: 225, corporate: 495 },
    itin: { application: 150, renewal: 125 },
    bookkeeping: { monthly: 150, reports: 75 },
  },
  promotions: [
    { title: "Early Tax Filing Discount", text: "File before February 15 and save $20 on your individual return.", startsOn: "", endsOn: "" },
    { title: "Free Shipping Supplies", text: "Free tape and bubble wrap with every packed shipment.", startsOn: "", endsOn: "" },
    { title: "Business Tax Packages", text: "Bookkeeping plus your business return in one yearly price.", startsOn: "", endsOn: "" },
  ],
  nigerOffice: { line1: "Quartier Plateau, Rue de la Sample", city: "Niamey", phone: "+227 20 00 00 00" },
  shippingRates: { usToNiger: { perLb: 8, minimum: 40 }, nigerToUs: { perLb: 10, minimum: 50 } },
  shippingEmails: true,
  workplace: true,
  services: { individualTax: true, businessTax: true, itin: true, bookkeeping: true, notary: true, moneyTransfer: true, shipping: true, printing: true, liveChat: true },
  isSample: true,
};

/** A row of the weekly schedule as the site shows it, e.g. "Monday – Saturday 9:00 AM – 7:00 PM". */
export type HoursRow =
  | { label: string; days: readonly number[]; open: string; close: string }
  | { label: string; days: readonly number[]; closed: true };

/** Groups consecutive days (Monday first) that share the same hours into one row. */
export function groupHours(weeklyHours: BusinessProfile["weeklyHours"]): HoursRow[] {
  const rows: HoursRow[] = [];
  let run: number[] = [];
  const sameAs = (a: number, b: number) => {
    const x = weeklyHours[a]!;
    const y = weeklyHours[b]!;
    return x.closed === y.closed && (x.closed || (x.open === y.open && x.close === y.close));
  };
  const flush = () => {
    if (run.length === 0) return;
    const first = WEEKDAY_NAMES[run[0]!];
    const last = WEEKDAY_NAMES[run[run.length - 1]!];
    const label = run.length === 1 ? first : `${first} – ${last}`;
    const day = weeklyHours[run[0]!]!;
    rows.push(day.closed ? { label, days: run, closed: true } : { label, days: run, open: day.open, close: day.close });
    run = [];
  };
  for (const weekday of WEEK_ORDER) {
    if (run.length > 0 && !sameAs(run[run.length - 1]!, weekday)) flush();
    run.push(weekday);
  }
  flush();
  return rows;
}

/** The profile plus values derived from it, as pages and documents use them. */
export type Business = BusinessProfile & {
  phoneE164: string;
  fullAddress: string;
  nigerOfficeAddress: string;
  googleMapsQuery: string;
  hours: HoursRow[];
};

export function deriveBusiness(profile: BusinessProfile): Business {
  const a = profile.address;
  const fullAddress = `${a.line1}, ${a.city}, ${a.state} ${a.zip}`;
  return {
    ...profile,
    phoneE164: `+1${usPhoneDigits(profile.phone) ?? ""}`,
    fullAddress,
    nigerOfficeAddress: `${profile.nigerOffice.line1}, ${profile.nigerOffice.city}, Niger`,
    googleMapsQuery: fullAddress,
    hours: groupHours(profile.weeklyHours),
  };
}

/** Stored data over the defaults, so a field added later never blanks the site. Null when it isn't valid. */
export function parseStoredProfile(stored: unknown): BusinessProfile | null {
  if (!stored || typeof stored !== "object") return null;
  const saved = stored as Record<string, unknown>;
  // Settings saved before a service existed get it switched on.
  const services = { ...DEFAULT_PROFILE.services, ...(typeof saved.services === "object" ? (saved.services as object) : {}) };
  const result = profileSchema.safeParse({ ...DEFAULT_PROFILE, ...saved, services });
  return result.success ? result.data : null;
}
