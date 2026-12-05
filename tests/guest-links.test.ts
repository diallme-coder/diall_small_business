import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_GUEST_LINK_DAYS,
  GUEST_LINK_DAY_OPTIONS,
  MAX_GUEST_LINK_DAYS,
  guestLinkDaysLabel,
  guestLinkExpiresAt,
  guestLinkHint,
  guestLinkIsActive,
  isGuestTokenFormat,
} from "../src/lib/guest-link-rules";

const NOW = new Date("2026-12-04T12:00:00.000Z");
const TOKEN = "A".repeat(43);

test("guest tokens are exactly 32 random bytes in base64url", () => {
  assert.equal(isGuestTokenFormat(TOKEN), true);
  assert.equal(isGuestTokenFormat("a".repeat(42)), false);
  assert.equal(isGuestTokenFormat("a".repeat(44)), false);
  assert.equal(isGuestTokenFormat(`${"a".repeat(42)}+`), false, "standard base64 padding/characters are not accepted");
  assert.equal(isGuestTokenFormat(`${"a".repeat(42)}=`), false);
  assert.equal(isGuestTokenFormat(null), false);
  assert.equal(isGuestTokenFormat(123), false);
});

test("the staff hint is only the end of the token", () => {
  const token = `${"a".repeat(37)}ABCDEF`;
  assert.equal(guestLinkHint(token), "ABCDEF");
  assert.ok(token.startsWith("a".repeat(37)), "the hint does not replace the token");
});

test("expiry is a whole number of days from creation", () => {
  assert.equal(guestLinkExpiresAt(7, NOW).toISOString(), "2026-12-11T12:00:00.000Z");
  assert.equal(guestLinkExpiresAt(1, NOW).toISOString(), "2026-12-05T12:00:00.000Z");
});

test("a link is active only before expiry and until it is revoked", () => {
  assert.equal(guestLinkIsActive({ expiresAt: new Date("2026-12-05T12:00:00.000Z"), revokedAt: null }, NOW), true);
  assert.equal(guestLinkIsActive({ expiresAt: NOW, revokedAt: null }, NOW), false, "the exact expiry moment is no longer usable");
  assert.equal(guestLinkIsActive({ expiresAt: new Date("2026-12-05T12:00:00.000Z"), revokedAt: NOW }, NOW), false);
});

test("staff can choose 1 to 30 days and the default is 7", () => {
  assert.ok(GUEST_LINK_DAY_OPTIONS.includes(DEFAULT_GUEST_LINK_DAYS));
  assert.equal(Math.max(...GUEST_LINK_DAY_OPTIONS), MAX_GUEST_LINK_DAYS);
  assert.ok(GUEST_LINK_DAY_OPTIONS.every((days) => Number.isInteger(days) && days >= 1 && days <= MAX_GUEST_LINK_DAYS));
  assert.equal(guestLinkDaysLabel(1), "1 day");
  assert.equal(guestLinkDaysLabel(7), "7 days");
});
