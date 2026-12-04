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

/**
 * A form start, counted from the form itself so the entry is independent of the page that renders it.
 * The homepage and a dedicated page mount the same forms; both must feed the same funnel.
 */
export const FUNNEL_START_EVENTS = ["booking.started", "quote.started", "refund.started"] as const;

/**
 * Fixed failure names, so the report can say why a funnel stopped without recording what was typed.
 * These are outcomes, not steps: one attempt can fail and a later attempt can still complete.
 */
export const FUNNEL_FAILURE_EVENTS = [
  { name: "booking.no_slots", label: "Booking: no open times" },
  { name: "booking.invalid", label: "Booking: invalid details" },
  { name: "quote.invalid_weight", label: "Quote: invalid weight" },
  { name: "quote.invalid", label: "Quote: invalid details" },
  { name: "tracking.not_found", label: "Tracking: number not found" },
  { name: "tracking.invalid", label: "Tracking: invalid number" },
  { name: "refund.invalid", label: "Refund: invalid details" },
] as const;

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

/**
 * Taps on the call, WhatsApp and book buttons. The surface is part of the fixed name, so the report can
 * separate the header, the phone quick bar and the mobile menu without a second attribute or listener.
 */
export const CTA_EVENTS = [
  { name: "cta.header.book", label: "Header: Book an appointment" },
  { name: "cta.header.call", label: "Header: Call the office" },
  { name: "cta.phone.book", label: "Phone quick bar: Book an appointment" },
  { name: "cta.phone.call", label: "Phone quick bar: Call the office" },
  { name: "cta.phone.whatsapp", label: "Phone quick bar: WhatsApp" },
  { name: "cta.menu.book", label: "Mobile menu: Book an appointment" },
] as const;

export type FunnelStartEvent = (typeof FUNNEL_START_EVENTS)[number];
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number]["name"];
export type FunnelFailureEvent = (typeof FUNNEL_FAILURE_EVENTS)[number]["name"];
export type CtaEvent = (typeof CTA_EVENTS)[number]["name"];
export type EventName = FunnelStartEvent | FunnelEvent | FunnelFailureEvent | CtaEvent;
export type FunnelEntryKind = "form" | "page";

type FunnelDefinition = {
  key: string;
  label: string;
  entry: FunnelStartEvent | "page.track";
  entryKind: FunnelEntryKind;
  actions: readonly FunnelEvent[];
  failures: readonly FunnelFailureEvent[];
};

/**
 * The four journeys the report follows. Form entries come from the shared form components, so a form
 * used on the homepage and on its own page feeds one funnel; tracking starts on its result page.
 * Every rate is a ratio of daily totals, not of individual visitors.
 */
export const FUNNELS = [
  {
    key: "booking",
    label: "Booking",
    entry: "booking.started",
    entryKind: "form",
    actions: ["booking.service_selected", "booking.time_selected", "booking.submitted"],
    failures: ["booking.no_slots", "booking.invalid"],
  },
  {
    key: "quote",
    label: "Shipping quote request",
    entry: "quote.started",
    entryKind: "form",
    actions: ["quote.calculated", "quote.requested"],
    failures: ["quote.invalid_weight", "quote.invalid"],
  },
  {
    key: "tracking",
    label: "Package tracking",
    entry: "page.track",
    entryKind: "page",
    actions: ["tracking.lookup"],
    failures: ["tracking.not_found", "tracking.invalid"],
  },
  {
    key: "refund",
    label: "Refund estimate",
    entry: "refund.started",
    entryKind: "form",
    actions: ["refund.calculated"],
    failures: ["refund.invalid"],
  },
] as const satisfies ReadonlyArray<FunnelDefinition>;

const PAGE_BY_PATH = new Map(TRACKED_PAGES.map((page) => [page.path, page]));
/** Label for a funnel action or failure, so the report reads the same as the lists above. */
const LABEL_BY_NAME = new Map<string, string>([
  ...FUNNEL_EVENTS.map((event) => [event.name, event.label] as const),
  ...FUNNEL_FAILURE_EVENTS.map((event) => [event.name, event.label] as const),
]);
const PAGE_VIEW_NAMES = new Set(TRACKED_PAGES.map((page) => page.name));
const EVENT_NAMES = new Set<string>([
  ...FUNNEL_START_EVENTS,
  ...FUNNEL_EVENTS.map((event) => event.name),
  ...FUNNEL_FAILURE_EVENTS.map((event) => event.name),
  ...CTA_EVENTS.map((event) => event.name),
]);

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

/** The last value of a comma-separated forwarding header, trimmed; null when absent or empty. */
const lastHeaderValue = (value: string | null): string | null => value?.split(",").at(-1)?.trim() || null;

/** A Host-style value as a URL host (lower case, default port dropped), or null if it is not one. */
function normalizedHost(value: string | null, protocol: string): string | null {
  const raw = lastHeaderValue(value);
  if (!raw) return null;
  try {
    return new URL(`${protocol}//${raw}`).host;
  } catch {
    return null;
  }
}

/**
 * True when a count came from this site. Browsers set `Sec-Fetch-Site` themselves and page script cannot
 * change it, and every browser POST carries `Origin`; a request that names another origin, or that the
 * browser marks cross-site or same-site, is refused before its body is read. A missing header (a server
 * or a test client) is left to the per-address limit: this stops other websites, not every HTTP client,
 * and a server-side caller can forge any header it likes.
 *
 * "This site" is the address the browser actually used — its `Host`, not Next's configured hostname:
 * `request.url` is built from the server's own host and would reject a preview deployment reached under
 * another name. `x-forwarded-host` covers a proxy that rewrites `Host`. The scheme is checked only in
 * the safe direction: a proxy that says https refuses an http Origin, while an https page is accepted
 * when Next reports the connection as http (it synthesizes that header from the backend socket).
 */
export function isSameOriginRequest(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("origin");
  if (origin === null) return true;

  let claimed: URL;
  try {
    claimed = new URL(origin);
  } catch {
    // "Origin: null" (a sandboxed frame or a local file) and any other non-URL value.
    return false;
  }
  if (claimed.protocol !== "http:" && claimed.protocol !== "https:") return false;

  // Only a proxy-declared https refuses a plain-http Origin (a downgrade). The reverse is not refused:
  // Next sets `x-forwarded-proto: http` from its own socket, so a TLS-terminating proxy can leave an
  // https page looking like http here, and refusing that would silently zero every count.
  const protocol = lastHeaderValue(request.headers.get("x-forwarded-proto"))?.replace(/:$/, "");
  if (protocol === "https" && claimed.protocol !== "https:") return false;

  const hosts = [
    request.headers.get("host"),
    request.headers.get("x-forwarded-host"),
    new URL(request.url).host,
  ].map((value) => normalizedHost(value, claimed.protocol));
  return hosts.includes(claimed.host);
}

/** How many days the admin report covers, and how many daily rows it lists. */
export const ANALYTICS_REPORT_DAYS = 30;
export const ANALYTICS_RECENT_DAYS = 14;

/**
 * A rate as the report shows it. Whole percents, except at the boundaries: a nonzero rate never
 * rounds down to "0%", a rate below 100% never rounds up to "100%", and a rate above 100% never
 * rounds down to "100%". Null means there was no denominator, so the page shows a dash instead of
 * inventing a rate.
 */
export function formatRate(rate: number | null): string {
  if (rate === null) return "—";
  const rounded = Math.round(rate * 100);
  if (rate > 0 && rounded === 0) return "<1%";
  if (rate < 1 && rounded === 100) return ">99%";
  if (rate > 1 && rounded === 100) return ">100%";
  return `${rounded}%`;
}

export type CounterRow = { day: string; name: string; count: number };

export type FunnelStepSummary = {
  name: string;
  label: string;
  count: number;
  /**
   * This action's count divided by the funnel entry for the first action, or by the action before it
   * for the rest. The entry is a form start for booking, quote and refund, and page views for tracking.
   * Null when that denominator is zero: there is no rate to show, rather than a misleading 0%.
   */
  rate: number | null;
};
export type FunnelFailureSummary = {
  name: FunnelFailureEvent;
  label: string;
  count: number;
  /** The failure count as a share of the funnel entry; null when the entry is zero. */
  ofEntry: number | null;
};
export type FunnelSummary = {
  key: string;
  label: string;
  entryCount: number;
  /** Whether the entry is form starts or page views; the page owns the wording. */
  entryKind: FunnelEntryKind;
  /** Actions only; the funnel entry is a denominator, not a repeated row. */
  actions: FunnelStepSummary[];
  /** Fixed reasons an attempt stopped, kept separate from the ordered steps. */
  failures: FunnelFailureSummary[];
};

export type AnalyticsSummary = {
  total: number;
  pages: Array<TrackedPage & { count: number }>;
  /** Button taps, kept separate from funnel steps so header and phone actions stay visible. */
  buttonTaps: Array<TrackedEvent & { count: number }>;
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
    buttonTaps: CTA_EVENTS.map((event) => ({ name: event.name, label: event.label, count: count(event.name) })),
    funnels: FUNNELS.map((funnel) => {
      const entryCount = count(funnel.entry);
      const actions = funnel.actions.map((name, index) => {
        const actionCount = count(name);
        // The first action is compared with the funnel entry; later actions with the action before.
        const previous = index === 0 ? entryCount : count(funnel.actions[index - 1]);
        return { name, label: LABEL_BY_NAME.get(name) ?? name, count: actionCount, rate: share(actionCount, previous) };
      });
      const failures = funnel.failures.map((name) => {
        const failureCount = count(name);
        return { name, label: LABEL_BY_NAME.get(name) ?? name, count: failureCount, ofEntry: share(failureCount, entryCount) };
      });
      return { key: funnel.key, label: funnel.label, entryCount, entryKind: funnel.entryKind, actions, failures };
    }),
    days: [...byDay.entries()].map(([day, counts]) => ({ day, ...counts })).sort((a, b) => (a.day < b.day ? 1 : -1)),
  };
}

/** True when any funnel entry, step or failure was counted; otherwise the report shows a short note, not zeros. */
export function hasFunnelCounts(funnels: ReadonlyArray<FunnelSummary>): boolean {
  return funnels.some(
    (funnel) =>
      funnel.entryCount > 0 ||
      funnel.actions.some((action) => action.count > 0) ||
      funnel.failures.some((failure) => failure.count > 0),
  );
}
