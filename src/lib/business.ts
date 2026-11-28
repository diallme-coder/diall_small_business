// Every business fact shown on the site comes from here. Replace the sample values
// before launch and set `isSample` to false.

export const BUSINESS = {
  isSample: true,
  name: "Diall Tax & Ship Center",
  legalName: "Diall Tax & Ship Center LLC",
  tagline: "Fast Tax Filing, Secure Package Shipping, Professional Business Services",
  phoneDisplay: "(718) 555-0142",
  phoneE164: "+17185550142",
  whatsappE164: "17185550142", // digits only, used for https://wa.me/<number>
  email: "hello@example.com",
  address: {
    line1: "1234 Grand Concourse",
    city: "Bronx",
    state: "NY",
    zip: "10451",
  },
  googleMapsQuery: "1234 Grand Concourse, Bronx, NY 10451",
  googleReviewsUrl: "", // e.g. https://g.page/r/<your-place-id>/review — leave empty until you have it
  timeZone: "America/New_York",
  // 0 = Sunday … 6 = Saturday. Monday–Saturday 9:00 AM – 7:00 PM.
  hours: [
    { label: "Monday – Saturday", days: [1, 2, 3, 4, 5, 6], open: "09:00", close: "19:00" },
    { label: "Sunday", days: [0], closed: true },
  ] as const,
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

export type HoursRow = (typeof BUSINESS.hours)[number];

// NYC law: give every tax client the Consumer Bill of Rights Regarding Tax Preparers before any
// discussion of tax preparation. The page links the official versions in many languages.
export const NYC_TAX_BILL_OF_RIGHTS_URL = "https://www.nyc.gov/site/dca/talk-money/file-your-taxes-rights.page";

export function fullAddress(): string {
  const a = BUSINESS.address;
  return `${a.line1}, ${a.city}, ${a.state} ${a.zip}`;
}

// Sample "starting at" prices. Shown with a sample marker while BUSINESS.isSample is true.
export const PRICES = {
  individual: { w2: 95, form1099: 125, refundAssistance: 0, efile: 25 },
  business: { llc: 350, soleProprietor: 225, corporate: 495 },
  itin: { application: 150, renewal: 125 },
  bookkeeping: { monthly: 150, reports: 75 },
} as const;

export const PROMOTIONS = [
  { id: "early-filing", title: "Early Tax Filing Discount", text: "File before February 15 and save $20 on your individual return." },
  { id: "free-supplies", title: "Free Shipping Supplies", text: "Free tape and bubble wrap with every packed shipment." },
  { id: "business-packages", title: "Business Tax Packages", text: "Bookkeeping plus your business return in one yearly price." },
] as const;

// Real testimonials only. Add entries with the client's written permission; the section stays hidden while empty.
export const TESTIMONIALS: ReadonlyArray<{ quote: string; name: string; service: string }> = [];
