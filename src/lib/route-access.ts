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

/**
 * Public API prefixes, deliberately not in the list above because every handler under them proves who is
 * calling before it acts: the CRON_SECRET bearer (`/api/cron`), the Stripe signature (`/api/stripe`), an
 * allowlisted event name and a rate limit (`/api/analytics`), an admin or staff permission checked inside
 * the handler (`/api/admin`, `/api/appearance`, `/api/images`, `/api/workplace`), and rate limits with a
 * signed-in customer on the chat routes (`/api/chat`). Kept here so the split is a decision, not an
 * omission; tests check that every route file under src/app/api is in one list or the other.
 */
export const SELF_GUARDED_PATHS: ReadonlyArray<string> = [
  "/api/analytics",
  "/api/admin",
  "/api/appearance",
  "/api/chat",
  "/api/cron",
  "/api/images",
  "/api/stripe",
  "/api/workplace",
];

/** True when the path needs a signed-in session before it runs. */
export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
