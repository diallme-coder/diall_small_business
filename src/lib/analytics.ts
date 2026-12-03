// What this site counts, and what it refuses to count. Pure, so the browser beacon, the API route, the
// package-tracking page and the admin report all read one list, and tests cover it.
//
// Privacy: a count is one number per day. No cookie, IP address, device or account identifier is stored
// with it, and nothing typed into a form ever becomes part of a name.

export type TrackedPage = { path: string; name: string; label: string };
export type TrackedEvent = { name: string; label: string };

/** Public pages worth counting. Anything not listed (admin, dashboard, sign-in, API routes) is never counted. */
export const TRACKED_PAGES: ReadonlyArray<TrackedPage> = [
  { path: "/", name: "page.home", label: "Home" },
  { path: "/services", name: "page.services", label: "Services" },
  { path: "/pricing", name: "page.pricing", label: "Pricing" },
  { path: "/book", name: "page.book", label: "Book an appointment" },
  { path: "/quote", name: "page.quote", label: "Shipping quote" },
  { path: "/track", name: "page.track", label: "Track a package" },
  { path: "/refund-estimator", name: "page.refund-estimator", label: "Refund estimator" },
  { path: "/faq", name: "page.faq", label: "FAQ" },
  { path: "/contact", name: "page.contact", label: "Contact" },
];

/** Steps inside the four funnels. Each is a bare count: the name is all that is sent. */
export const FUNNEL_EVENTS = [
  { name: "booking.service_selected", label: "Booking: service chosen" },
  { name: "booking.time_selected", label: "Booking: date and time chosen" },
  { name: "booking.submitted", label: "Booking: form submitted" },
  { name: "quote.calculated", label: "Quote: price shown" },
  { name: "quote.requested", label: "Quote: request sent" },
  { name: "tracking.lookup", label: "Tracking: number looked up" },
  { name: "refund.calculated", label: "Refund estimate: shown" },
] as const;

/** Taps on the call and book buttons, which is how a visitor enters a funnel from the header or the phone bar. */
export const CTA_EVENTS = [
  { name: "cta.book", label: "Button: Book an appointment" },
  { name: "cta.call", label: "Button: Call the office" },
  { name: "cta.whatsapp", label: "Button: WhatsApp" },
] as const;

/** Every counted event: funnel steps and button taps. */
const EVENT_LIST = [...FUNNEL_EVENTS, ...CTA_EVENTS];

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number]["name"];
export type CtaEvent = (typeof CTA_EVENTS)[number]["name"];
export type EventName = FunnelEvent | CtaEvent;

/**
 * The four journeys the report follows, each starting at the page a visitor opens and ending in the action
 * that completes it. The rates between steps are ratios of the daily counts, not of individual visitors, so
 * nothing new is stored: still one number per day and name.
 */
export const FUNNELS = [
  { key: "booking", label: "Booking", steps: ["page.book", "booking.service_selected", "booking.time_selected", "booking.submitted"] },
  { key: "quote", label: "Shipping quote request", steps: ["page.quote", "quote.calculated", "quote.requested"] },
  { key: "tracking", label: "Package tracking", steps: ["page.track", "tracking.lookup"] },
  { key: "refund", label: "Refund estimate", steps: ["page.refund-estimator", "refund.calculated"] },
] as const satisfies ReadonlyArray<{ key: string; label: string; steps: ReadonlyArray<string> }>;

export type FunnelKey = (typeof FUNNELS)[number]["key"];

const PAGE_BY_PATH = new Map(TRACKED_PAGES.map((page) => [page.path, page]));
/** Label for any counted name, so a funnel step reads the same as its row in the lists above. */
const LABEL_BY_NAME = new Map<string, string>([
  ...TRACKED_PAGES.map((page) => [page.name, page.label] as const),
  ...EVENT_LIST.map((event) => [event.name, event.label] as const),
]);
const PAGE_VIEW_NAMES = new Set(TRACKED_PAGES.map((page) => page.name));
const EVENT_NAMES = new Set<string>(EVENT_LIST.map((event) => event.name));

/**
 * The counter name for a pathname, or null for a page we do not count. Query strings and hashes are
 * dropped, so a tracking number or an email in the address bar never reaches the database.
 */
export function pageviewName(pathname: string): string | null {
  const path = `/${(pathname.split(/[?#]/)[0] ?? "").split("/").filter(Boolean).join("/")}`;
  return PAGE_BY_PATH.get(path)?.name ?? null;
}

/** True for exactly the names in the two lists above, so a form value cannot be counted as an event. */
export function isTrackedName(name: string): boolean {
  return PAGE_VIEW_NAMES.has(name) || EVENT_NAMES.has(name);
}

/** True when the browser asked not to be measured (Do Not Track or Global Privacy Control). */
export const trackingRefused = (dnt: string | null, gpc: string | null): boolean => dnt === "1" || gpc === "1";

/** How many days the admin report covers, and how many daily rows it lists. */
export const ANALYTICS_REPORT_DAYS = 30;
export const ANALYTICS_RECENT_DAYS = 14;

export type CounterRow = { day: string; name: string; count: number };

export type FunnelStepSummary = { name: string; label: string; count: number; fromPrevious: number | null };
export type FunnelSummary = {
  key: string;
  label: string;
  steps: FunnelStepSummary[];
  entered: number;
  completed: number;
  /** Completed divided by entered, or null when the first step was never counted. */
  conversion: number | null;
};

export type AnalyticsSummary = {
  total: number;
  pages: Array<TrackedPage & { count: number }>;
  events: Array<TrackedEvent & { count: number }>;
  funnels: FunnelSummary[];
  days: Array<{ day: string; views: number; events: number }>;
};

/** Totals for the admin report. Rows whose name this version no longer counts are left out. */
export function summarizeCounters(rows: readonly CounterRow[]): AnalyticsSummary {
  const totals = new Map<string, number>();
  const byDay = new Map<string, { views: number; events: number }>();

  for (const row of rows) {
    if (!isTrackedName(row.name)) continue;
    totals.set(row.name, (totals.get(row.name) ?? 0) + row.count);
    const day = byDay.get(row.day) ?? { views: 0, events: 0 };
    if (PAGE_VIEW_NAMES.has(row.name)) day.views += row.count;
    else day.events += row.count;
    byDay.set(row.day, day);
  }

  const count = (name: string) => totals.get(name) ?? 0;
  // A rate needs both numbers to exist; with nothing counted above, there is nothing to convert.
  const share = (part: number, whole: number) => (whole === 0 ? null : part / whole);
  return {
    total: [...totals.values()].reduce((sum, n) => sum + n, 0),
    pages: TRACKED_PAGES.map((page) => ({ ...page, count: count(page.name) })),
    events: EVENT_LIST.map((event) => ({ name: event.name, label: event.label, count: count(event.name) })),
    funnels: FUNNELS.map((funnel) => {
      const counted = funnel.steps.map((name) => ({ name, label: LABEL_BY_NAME.get(name) ?? name, count: count(name) }));
      const steps = counted.map((step, index) => ({ ...step, fromPrevious: index === 0 ? null : share(step.count, counted[index - 1]?.count ?? 0) }));
      const entered = counted[0]?.count ?? 0;
      const completed = counted[counted.length - 1]?.count ?? 0;
      return { key: funnel.key, label: funnel.label, steps, entered, completed, conversion: share(completed, entered) };
    }),
    days: [...byDay.entries()].map(([day, counts]) => ({ day, ...counts })).sort((a, b) => (a.day < b.day ? 1 : -1)),
  };
}
