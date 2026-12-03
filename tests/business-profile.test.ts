import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PROFILE, activePromotions, deriveBusiness, groupHours, isPromotionActive, parseStoredProfile, profileSchema } from "../src/lib/business-profile";
import { todayISO } from "../src/lib/business-time";

test("default hours group into Monday–Saturday and Sunday closed", () => {
  const rows = groupHours(DEFAULT_PROFILE.weeklyHours);
  assert.deepEqual(rows, [
    { label: "Monday – Saturday", days: [1, 2, 3, 4, 5, 6], open: "09:00", close: "19:00" },
    { label: "Sunday", days: [0], closed: true },
  ]);
});

test("a day with different hours splits the group", () => {
  const weekly = DEFAULT_PROFILE.weeklyHours.map((d, i) => (i === 6 ? { closed: false, open: "10:00", close: "16:00" } : d));
  const labels = groupHours(weekly).map((r) => r.label);
  assert.deepEqual(labels, ["Monday – Friday", "Saturday", "Sunday"]);
});

test("phone numbers are normalized and the call link is derived", () => {
  const parsed = profileSchema.parse({ ...DEFAULT_PROFILE, phone: "718.555.0199", whatsapp: "718 555 0199" });
  assert.equal(parsed.phone, "(718) 555-0199");
  assert.equal(parsed.whatsapp, "17185550199");
  assert.equal(deriveBusiness(parsed).phoneE164, "+17185550199");
});

test("invalid settings are rejected with field errors", () => {
  const result = profileSchema.safeParse({
    ...DEFAULT_PROFILE,
    phone: "123",
    address: { ...DEFAULT_PROFILE.address, zip: "1045" },
    weeklyHours: DEFAULT_PROFILE.weeklyHours.map((d, i) => (i === 1 ? { closed: false, open: "19:00", close: "09:00" } : d)),
    googleReviewsUrl: "http://example.com",
  });
  assert.ok(!result.success);
  const paths = result.error.issues.map((i) => i.path.join("."));
  for (const path of ["phone", "address.zip", "weeklyHours.1.close", "googleReviewsUrl"]) assert.ok(paths.includes(path), path);
});

const promo = (title: string, startsOn: string, endsOn: string) => ({ title, text: `Details for ${title}.`, startsOn, endsOn });

test("a promotion shows only between its start and end dates, both included", () => {
  const early = promo("Early Tax Filing", "2026-01-02", "2026-02-15");
  assert.equal(isPromotionActive(early, "2026-01-01"), false);
  assert.equal(isPromotionActive(early, "2026-01-02"), true);
  assert.equal(isPromotionActive(early, "2026-02-15"), true);
  assert.equal(isPromotionActive(early, "2026-02-16"), false);
});

test("an empty promotion date leaves that side open", () => {
  assert.equal(isPromotionActive(promo("Evergreen", "", ""), "2031-07-04"), true);
  assert.equal(isPromotionActive(promo("From now on", "2026-12-01", ""), "2029-01-01"), true);
  assert.equal(isPromotionActive(promo("Ends soon", "", "2026-02-15"), "2026-02-16"), false);
});

test("only the promotions running on that day are listed, in saved order", () => {
  const promotions = [
    promo("Expired", "2026-01-01", "2026-02-15"),
    promo("Running", "2026-03-01", "2026-04-15"),
    promo("Later", "2026-11-01", "2026-12-31"),
  ];
  assert.deepEqual(activePromotions(promotions, "2026-04-01").map((p) => p.title), ["Running"]);
  assert.deepEqual(activePromotions(promotions, "2026-12-31").map((p) => p.title), ["Later"]);
  assert.deepEqual(activePromotions(promotions, "2027-01-01"), []);
});

test("a one-day promotion shows on that day only, and an empty list lists nothing", () => {
  const oneDay = promo("Deadline day", "2026-04-15", "2026-04-15");
  assert.equal(isPromotionActive(oneDay, "2026-04-14"), false);
  assert.equal(isPromotionActive(oneDay, "2026-04-15"), true);
  assert.equal(isPromotionActive(oneDay, "2026-04-16"), false);
  assert.deepEqual(activePromotions([], "2026-04-15"), []);
});

test("the gate follows the New York date, not UTC", () => {
  const untilYearEnd = promo("Early Tax Filing", "2026-01-02", "2026-12-31");

  // 04:30 UTC on Jan 1 is still 23:30 on Dec 31 in New York, so the offer is still running.
  const lateInNewYork = new Date("2027-01-01T04:30:00Z");
  assert.equal(todayISO(lateInNewYork), "2026-12-31");
  assert.equal(isPromotionActive(untilYearEnd, todayISO(lateInNewYork)), true);

  // An hour later the New York date has turned, and with it the offer.
  const afterMidnight = new Date("2027-01-01T05:30:00Z");
  assert.equal(todayISO(afterMidnight), "2027-01-01");
  assert.equal(isPromotionActive(untilYearEnd, todayISO(afterMidnight)), false);
});

test("a promotion date must be a real, zero-padded date, because the order comparison relies on it", () => {
  for (const bad of ["2026-1-02", "02/15/2026", "2026-2-30"]) {
    const result = profileSchema.safeParse({ ...DEFAULT_PROFILE, promotions: [promo("Dated badly", bad, "")] });
    assert.equal(result.success, false, bad);
  }
});

test("a promotion whose end is before its start is rejected on the end field", () => {
  const result = profileSchema.safeParse({
    ...DEFAULT_PROFILE,
    promotions: [promo("Backwards", "2026-02-15", "2026-02-01")],
  });
  assert.ok(!result.success);
  assert.ok(result.error.issues.some((issue) => issue.path.join(".") === "promotions.0.endsOn"));
  const invalidDate = profileSchema.safeParse({ ...DEFAULT_PROFILE, promotions: [promo("Typo", "2026-02-30", "")] });
  assert.ok(!invalidDate.success);
});

test("promotions saved before dates existed keep showing", () => {
  const parsed = parseStoredProfile({ promotions: [{ title: "Free Supplies", text: "With every shipment." }] });
  assert.deepEqual(parsed?.promotions, [{ title: "Free Supplies", text: "With every shipment.", startsOn: "", endsOn: "" }]);
});

test("stored settings fill missing fields from the defaults and reject bad data", () => {
  const partial = parseStoredProfile({ name: "Real Name Tax & Ship" });
  assert.equal(partial?.name, "Real Name Tax & Ship");
  assert.equal(partial?.email, DEFAULT_PROFILE.email);
  assert.equal(parseStoredProfile({ email: "not-an-email" }), null);
  assert.equal(parseStoredProfile(null), null);
});
