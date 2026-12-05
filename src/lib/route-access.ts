// Which paths need a sign-in before the page or handler runs. Pure, so the middleware uses it and tests
// can prove exactly what is protected and what is left to guard itself.
//
// Role checks (staff/admin) never happen here: every page and action checks again on the server with
// requireStaff() / requirePermission(), because a middleware rule is not a security boundary for data.

/**
 * Sign-in is required for these paths and everything under them (a segment prefix, not a string prefix:
 * "/admin" covers "/admin/analytics" but not "/administrator").
 */
export const PROTECTED_PATHS: ReadonlyArray<string> = [
  "/dashboard",
  "/admin",
  "/staff-mfa",
  "/api/documents",
  "/api/receipts",
  "/api/checkout",
  "/api/labels",
];

export type SelfGuardedRoute = {
  /** The route file's URL, with "[id]" kept as a segment. */
  readonly path: string;
  /** The function every exported handler in that file calls before it acts on the request. */
  readonly guard: string;
};

/**
 * Public API routes: the middleware does not stop them, so every handler under them has to prove something
 * itself. The function named is that proof, in the same spirit for each kind:
 *
 * - a signed-in session        `getCurrentUser` (customer), `apiUser` (customer or staff, returning the 401/403)
 * - a staff member             `getStaffForApi` (staff, and only behind two-step sign-in)
 * - the CRON_SECRET bearer     `cronRefusal`
 * - a valid guest link token   `resolveGuestLink`
 * - a Stripe signature         `constructEvent`
 * - a Twilio signature         `verifyTwilioSignature`
 * - an allowlisted event name  `isTrackedName`
 * - only what staff published  `getAppearance` (the two appearance routes serve a public asset by design)
 *
 * The list is checked, not trusted: tests/self-guarded-routes.test.ts parses each file below with the
 * TypeScript compiler and fails when a handler no longer makes its call, and the route test fails when a
 * route under src/app/api is in neither list or an entry outlives its file. So a new public API route needs
 * a real guard before the suite passes, not just a line in this array.
 */
export const SELF_GUARDED_ROUTES: ReadonlyArray<SelfGuardedRoute> = [
  { path: "/api/admin/activity/export", guard: "getStaffForApi" },
  { path: "/api/admin/reports/sales-tax/export", guard: "getStaffForApi" },
  { path: "/api/admin/chat", guard: "getStaffForApi" },
  { path: "/api/admin/chat/[id]", guard: "getStaffForApi" },
  { path: "/api/analytics", guard: "isTrackedName" },
  { path: "/api/appearance/image/[slot]", guard: "getAppearance" },
  { path: "/api/appearance/video", guard: "getAppearance" },
  { path: "/api/appearance/video/confirm", guard: "apiUser" },
  { path: "/api/appearance/video/upload-url", guard: "apiUser" },
  { path: "/api/chat", guard: "getCurrentUser" },
  { path: "/api/chat/files/[id]", guard: "getCurrentUser" },
  { path: "/api/chat/files/[id]/confirm", guard: "getCurrentUser" },
  { path: "/api/chat/files/upload-url", guard: "getCurrentUser" },
  { path: "/api/chat/messages", guard: "getCurrentUser" },
  { path: "/api/cron/appointments", guard: "cronRefusal" },
  { path: "/api/cron/sessions", guard: "cronRefusal" },
  { path: "/api/guest/checkout", guard: "resolveGuestLink" },
  { path: "/api/guest/documents/[id]/confirm", guard: "resolveGuestLink" },
  { path: "/api/guest/documents/upload-url", guard: "resolveGuestLink" },
  { path: "/api/images/[id]", guard: "getCurrentUser" },
  { path: "/api/images/[id]/confirm", guard: "getCurrentUser" },
  { path: "/api/images/upload-url", guard: "apiUser" },
  { path: "/api/invoices/[id]", guard: "apiUser" },
  { path: "/api/stripe/webhook", guard: "constructEvent" },
  { path: "/api/twilio/sms", guard: "verifyTwilioSignature" },
  { path: "/api/workplace/forms/[id]", guard: "getStaffForApi" },
  { path: "/api/workplace/templates/[id]/confirm", guard: "getStaffForApi" },
  { path: "/api/workplace/templates/[id]/file", guard: "getStaffForApi" },
  { path: "/api/workplace/templates/upload-url", guard: "getStaffForApi" },
];

/** True when the path needs a signed-in session before it runs. */
export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
