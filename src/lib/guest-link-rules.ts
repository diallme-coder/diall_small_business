// Shared, client-safe rules for staff-issued customer links. The token is a bearer secret: 32 random bytes,
// base64url-encoded. Only the server hashes and stores it; these rules are all the browser and tests need.

/** 32 random bytes in base64url are always 43 characters, with no padding. */
export const GUEST_LINK_TOKEN_LENGTH = 43;

/** Days a staff member can choose when a link is created. */
export const GUEST_LINK_DAY_OPTIONS = [1, 3, 7, 14, 30] as const;

export const DEFAULT_GUEST_LINK_DAYS = 7;
export const MAX_GUEST_LINK_DAYS = 30;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** A syntactically possible token. Unknown and malformed tokens are refused without touching the database. */
export function isGuestTokenFormat(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

/** The last few characters, shown to staff so two links can be told apart without exposing either. */
export function guestLinkHint(token: string): string {
  return token.slice(-6);
}

/** The expiry for a link created now. The action validates days before calling this. */
export function guestLinkExpiresAt(days: number, now = new Date()): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

/** A link works only before its expiry and until staff revoke it. */
export function guestLinkIsActive(
  link: { expiresAt: Date; revokedAt: Date | null },
  now = new Date(),
): boolean {
  return link.revokedAt === null && link.expiresAt.getTime() > now.getTime();
}

/** "7 days" / "1 day", used in staff messages. */
export function guestLinkDaysLabel(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}
