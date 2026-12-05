// Twilio's inbound START/STOP webhook: the signature must prove the request, and the body must be
// read the same way Twilio matches keywords, so the local opt-out mirror stays truthful.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import {
  twilioOptOutAction,
  twilioSenderPhone,
  twilioSignature,
  twilioWebhookUrl,
  verifyTwilioSignature,
} from "../src/lib/twilio-webhook";

const AUTH_TOKEN = "test-auth-token";
const WEBHOOK_URL = "https://www.diall.dev/api/twilio/sms";

test("Twilio's signature covers the exact URL and alphabetically sorted form fields", () => {
  const params = new URLSearchParams();
  params.set("MessageSid", "SM123");
  params.set("From", "+17185550101");
  params.set("Body", "STOP");
  // Twilio concatenates the URL with name + value for each field, sorted by name.
  const expected = createHmac("sha1", AUTH_TOKEN)
    .update(`${WEBHOOK_URL}BodySTOPFrom+17185550101MessageSidSM123`)
    .digest("base64");
  assert.equal(twilioSignature(AUTH_TOKEN, WEBHOOK_URL, params), expected);
  assert.equal(verifyTwilioSignature(AUTH_TOKEN, expected, WEBHOOK_URL, params), true);
});

test("Twilio's published signature fixture matches", () => {
  // From Twilio's own request-validator tests: token 12345, these fields, this exact URL.
  const params = new URLSearchParams({
    CallSid: "CA1234567890ABCDE",
    Caller: "+14158675309",
    Digits: "1234",
    From: "+14158675309",
    To: "+18005551212",
  });
  assert.equal(
    twilioSignature("12345", "https://mycompany.com/myapp.php?foo=1&bar=2", params),
    "RSOYDt4T1cUTdK1PDd93/VVr8B8=",
  );
});

test("a missing, malformed or mismatched signature is refused", () => {
  const params = new URLSearchParams({ Body: "STOP", From: "+17185550101" });
  const signature = twilioSignature(AUTH_TOKEN, WEBHOOK_URL, params);
  assert.equal(verifyTwilioSignature(AUTH_TOKEN, null, WEBHOOK_URL, params), false);
  assert.equal(verifyTwilioSignature(AUTH_TOKEN, "", WEBHOOK_URL, params), false);
  assert.equal(verifyTwilioSignature(AUTH_TOKEN, "not-base64", WEBHOOK_URL, params), false);
  assert.equal(verifyTwilioSignature(AUTH_TOKEN, signature, "https://www.diall.dev/other", params), false);
  assert.equal(verifyTwilioSignature("wrong-token", signature, WEBHOOK_URL, params), false);
  assert.equal(
    verifyTwilioSignature(AUTH_TOKEN, signature, WEBHOOK_URL, new URLSearchParams({ Body: "START", From: "+17185550101" })),
    false,
  );
});

test("OptOutType is authoritative and body keywords are the fallback", () => {
  assert.equal(twilioOptOutAction(new URLSearchParams({ OptOutType: "STOP" })), "stop");
  assert.equal(twilioOptOutAction(new URLSearchParams({ OptOutType: "start", Body: "hello" })), "start");
  assert.equal(twilioOptOutAction(new URLSearchParams({ OptOutType: "START", Body: "STOP" })), "start", "OptOutType wins over the body");
  assert.equal(twilioOptOutAction(new URLSearchParams({ OptOutType: "STOP", Body: "START" })), "stop", "OptOutType wins over the body");
  assert.equal(twilioOptOutAction(new URLSearchParams({ OptOutType: "HELP" })), "help");

  for (const body of ["STOP", "stop", "  sToP  ", "STOPALL", "unsubscribe", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT"]) {
    assert.equal(twilioOptOutAction(new URLSearchParams({ Body: body })), "stop", body);
  }
  for (const body of ["START", "start", "  sTaRt  ", "UNSTOP"]) {
    assert.equal(twilioOptOutAction(new URLSearchParams({ Body: body })), "start", body);
  }
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "YES" })), null, "YES alone is long-code-only and not safe to guess");
  assert.equal(
    twilioOptOutAction(new URLSearchParams({ OptOutType: "START", Body: "YES" })),
    "start",
    "a long-code YES Twilio reports as START is honored",
  );
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "HELP" })), "help");
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "STOP please" })), null, "the whole body must match");
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "STOP!" })), null, "Twilio does not strip punctuation");
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "YES!" })), null, "a YES Twilio did not accept must not unblock");
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "STOPPED" })), null);
  assert.equal(twilioOptOutAction(new URLSearchParams({ Body: "UNSTOPPABLE" })), null);
  assert.equal(twilioOptOutAction(new URLSearchParams()), null);
});

test("a WhatsApp sender is normalized to the same local line", () => {
  assert.equal(twilioSenderPhone("whatsapp:+1 (718) 555-0101"), "+17185550101");
  assert.equal(twilioSenderPhone("+17185550101"), "+17185550101");
  assert.equal(twilioSenderPhone("WhatsApp:+45 32 12 34 56"), "+4532123456");
  assert.equal(twilioSenderPhone("whatsapp:07123 456789"), null, "a local trunk zero cannot be guessed");
  assert.equal(twilioSenderPhone(null), null);
});

test("the webhook URL is the canonical origin plus the route", () => {
  assert.equal(twilioWebhookUrl("https://www.diall.dev"), WEBHOOK_URL);
  assert.equal(twilioWebhookUrl("http://localhost:3000"), "http://localhost:3000/api/twilio/sms");
});

test("the route checks the signature before it changes the opt-out list", () => {
  const route = readFileSync(join(process.cwd(), "src", "app", "api", "twilio", "sms", "route.ts"), "utf8");
  const guard = route.indexOf("verifyTwilioSignature(");
  const add = route.indexOf("addPhoneOptOut(");
  const remove = route.indexOf("removePhoneOptOut(");
  assert.ok(guard > -1, "the route no longer calls verifyTwilioSignature");
  assert.ok(add > guard, "the signature must be checked before a STOP is applied");
  assert.ok(remove > guard, "the signature must be checked before a START is applied");
});
