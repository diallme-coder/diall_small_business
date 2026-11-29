// Fixed business facts that change only with a code review: compliance switches, booking rules and
// languages. The details staff edit (name, contact, address, hours, prices, promotions) live in the
// database; read them with getBusiness() from business-settings.ts. Defaults: business-profile.ts.

export const BUSINESS = {
  timeZone: "America/New_York",
  languages: ["English", "Español", "Français"],
  appointmentMinutes: 60,
  appointmentsPerSlot: 2, // preparers available at the same time

  // Compliance switches — see docs/compliance-notes.md and docs/legal-review.md
  isCAA: true, // IRS Certifying Acceptance Agent
  // NYC rules require telling clients whether you will represent them in an audit. Only set true
  // if a CPA, enrolled agent or attorney on staff actually provides audit representation.
  representsAtAudit: false,
  uspsApprovedProvider: true,
  // Money transfers go through a licensed money transmitter the store is an agent for.
  // No provider is named on the site; add one here only after an attorney approves the wording.
  moneyTransfer: { provider: null as string | null },
} as const;

export type { Business, BusinessProfile, HoursRow } from "./business-profile";

// NYC law: give every tax client the Consumer Bill of Rights Regarding Tax Preparers before any
// discussion of tax preparation. The page links the official versions in many languages.
export const NYC_TAX_BILL_OF_RIGHTS_URL = "https://www.nyc.gov/site/dca/talk-money/file-your-taxes-rights.page";

// Real testimonials only. Add entries with the client's written permission; the section stays hidden while empty.
export const TESTIMONIALS: ReadonlyArray<{ quote: string; name: string; service: string }> = [];
