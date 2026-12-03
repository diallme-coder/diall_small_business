// Fixed business facts that change only with a code review: compliance switches, booking rules and
// languages. The details staff edit (name, contact, address, hours, prices, promotions) live in the
// database; read them with getBusiness() from business-settings.ts. Defaults: business-profile.ts.

export const BUSINESS = {
  timeZone: "America/New_York",
  languages: ["English", "Español", "Français"],

  // Compliance switches — see docs/compliance-notes.md and docs/legal-review.md
  isCAA: true, // IRS Certifying Acceptance Agent
  // NYC rules require telling clients whether you will represent them in an audit. Only set true
  // if a CPA, enrolled agent or attorney on staff actually provides audit representation.
  representsAtAudit: false,
  // Money transfers go through a licensed money transmitter the store is an agent for.
  // No provider is named on the site; add one here only after an attorney approves the wording.
  moneyTransfer: { provider: null as string | null },
} as const;

/**
 * Booking rules. `minutes` sets how long each appointment type takes and therefore how far apart its
 * slots sit; `concurrent` is how many of that type may run at once (one per staff member who handles
 * it); `perDay` caps the whole day so a run of short consultations cannot fill every hour twice over;
 * `reminderLeadHours` is how far ahead the 24-hour reminder goes out: the cron runs hourly, so each
 * appointment is reminded at the first run inside that window, about a day before.
 * Closed days (holidays) are staff data and live with the opening hours in business settings.
 */
export const APPOINTMENTS = {
  minutes: { TAX_CONSULTATION: 30, TAX_FILING: 60, BUSINESS_TAX: 90 },
  concurrent: { TAX_CONSULTATION: 2, TAX_FILING: 2, BUSINESS_TAX: 1 },
  perDay: 20,
  reminderLeadHours: 24,
} as const;

/**
 * What to bring to a tax appointment, as the confirmation and reminder emails list it. The FAQ answer
 * (src/components/site/faq-data.ts, "What should I bring to a tax appointment?") spells out the same
 * requirements in prose; keep the two in step.
 */
export const APPOINTMENT_CHECKLIST = [
  "Photo ID for the person signing",
  "Social Security cards or ITIN letters for everyone on the return",
  "Every W-2 and 1099",
  "Last year's tax return",
  "Any IRS or state letters you received",
  "If self-employed: income records and expense receipts",
  "For direct deposit: a voided check",
] as const;

export type BookableService = keyof typeof APPOINTMENTS.minutes;

export type { Business, BusinessProfile, HoursRow } from "./business-profile";

// NYC law: give every tax client the Consumer Bill of Rights Regarding Tax Preparers before any
// discussion of tax preparation. The page links the official versions in many languages.
export const NYC_TAX_BILL_OF_RIGHTS_URL = "https://www.nyc.gov/site/dca/talk-money/file-your-taxes-rights.page";

// Real testimonials only. Add entries with the client's written permission; the section stays hidden while empty.
export const TESTIMONIALS: ReadonlyArray<{ quote: string; name: string; service: string }> = [];
