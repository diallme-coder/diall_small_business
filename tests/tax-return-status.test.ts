// The customer dashboard's tax return card wording: a W-7 is an application, not a return, and every status
// has a plain-language label.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RETURN_STATUS, RETURN_TYPE } from "../src/lib/status-display";

test("the customer card calls a W-7 an application, not a return", () => {
  assert.equal(RETURN_TYPE.ITIN_W7.title, "ITIN (W-7) application");
  assert.equal(RETURN_TYPE.INDIVIDUAL.title, "Individual return");
  assert.equal(RETURN_TYPE.BUSINESS.title, "Business return");
});

test("every return status and type has a label the customer can read", () => {
  for (const status of Object.values(RETURN_STATUS)) assert.ok(status.label.length > 0);
  for (const type of Object.values(RETURN_TYPE)) assert.ok(type.label.length > 0 && type.title.length > 0);
});
