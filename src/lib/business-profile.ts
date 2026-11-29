import { z } from "zod";

// The business details staff edit in Admin → Business settings. Pure and client-safe: the admin form,
// the server loader (business-settings.ts) and tests share these rules. Fixed facts (compliance
// switches, booking rules, languages) stay in business.ts.

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Display and editing order: the week starts on Monday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Every listed "starting at" price, in the order the site shows them. Labels are shared by the site and the admin form. */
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

const price = z.number({ error: "Enter a price in whole dollars." }).int("Use whole dollars.").min(0, "Use 0 or more.").max(100_000, "That price looks too high.");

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
  prices: z.object({
    individual: z.object({ w2: price, form1099: price, refundAssistance: price, efile: price }),
    business: z.object({ llc: price, soleProprietor: price, corporate: price }),
    itin: z.object({ application: price, renewal: price }),
    bookkeeping: z.object({ monthly: price, reports: price }),
  }),
  promotions: z
    .array(z.object({ title: text("a promotion title", 60), text: text("the promotion text", 200) }))
    .max(MAX_PROMOTIONS, `Show at most ${MAX_PROMOTIONS} promotions.`),
  /** While true the site shows "sample information" notices and marks prices as samples. */
  isSample: z.boolean(),
});

export type BusinessProfile = z.output<typeof profileSchema>;
export type BusinessPrices = BusinessProfile["prices"];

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
  prices: {
    individual: { w2: 95, form1099: 125, refundAssistance: 0, efile: 25 },
    business: { llc: 350, soleProprietor: 225, corporate: 495 },
    itin: { application: 150, renewal: 125 },
    bookkeeping: { monthly: 150, reports: 75 },
  },
  promotions: [
    { title: "Early Tax Filing Discount", text: "File before February 15 and save $20 on your individual return." },
    { title: "Free Shipping Supplies", text: "Free tape and bubble wrap with every packed shipment." },
    { title: "Business Tax Packages", text: "Bookkeeping plus your business return in one yearly price." },
  ],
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
    googleMapsQuery: fullAddress,
    hours: groupHours(profile.weeklyHours),
  };
}

/** Stored data over the defaults, so a field added later never blanks the site. Null when it isn't valid. */
export function parseStoredProfile(stored: unknown): BusinessProfile | null {
  if (!stored || typeof stored !== "object") return null;
  const result = profileSchema.safeParse({ ...DEFAULT_PROFILE, ...(stored as Record<string, unknown>) });
  return result.success ? result.data : null;
}
