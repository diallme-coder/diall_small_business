import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PROFILE, deriveBusiness, groupHours, parseStoredProfile, profileSchema } from "../src/lib/business-profile";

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

test("stored settings fill missing fields from the defaults and reject bad data", () => {
  const partial = parseStoredProfile({ name: "Real Name Tax & Ship" });
  assert.equal(partial?.name, "Real Name Tax & Ship");
  assert.equal(partial?.email, DEFAULT_PROFILE.email);
  assert.equal(parseStoredProfile({ email: "not-an-email" }), null);
  assert.equal(parseStoredProfile(null), null);
});
