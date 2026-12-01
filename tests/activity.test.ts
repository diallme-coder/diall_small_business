import { test } from "node:test";
import assert from "node:assert/strict";
import { actorRoleOf, safeDetails, targetHref } from "../src/lib/activity-rules";
import { can } from "../src/lib/permissions";

test("only admins can see the activity history", () => {
  assert.ok(can("ADMIN", "activity.view"));
  assert.ok(!can("STAFF", "activity.view"));
  assert.ok(!can("CUSTOMER", "activity.view"));
});

test("roles are shown as User, Staff, Admin or Visitor", () => {
  assert.equal(actorRoleOf("CUSTOMER"), "USER");
  assert.equal(actorRoleOf("STAFF"), "STAFF");
  assert.equal(actorRoleOf("ADMIN"), "ADMIN");
  assert.equal(actorRoleOf(null), "GUEST");
});

test("details never keep secrets or long values", () => {
  const out = safeDetails({ fields: ["phone", "email"], password: "hunter2", ssn: "123-45-6789", cardNumber: "4111", note: "x".repeat(200), count: 3, nested: { a: 1 } });
  assert.deepEqual(Object.keys(out ?? {}).sort(), ["count", "fields", "note"]);
  assert.equal(out?.fields, "phone, email");
  assert.ok(String(out?.note).length <= 120);
  assert.equal(safeDetails(undefined), undefined);
});

test("history lines link to the record they are about", () => {
  assert.equal(targetHref("customer", "c1"), "/admin/customers/c1");
  assert.equal(targetHref("shipment", "s1"), "/admin/shipping/s1");
  assert.equal(targetHref("user", "u1"), "/admin/activity?person=u1");
  assert.equal(targetHref(null, "x"), null);
  assert.equal(targetHref("unknown", "x"), null);
});
