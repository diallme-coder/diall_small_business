// Appointment emails: the confirmation is sent when a booking is made, the reminder a day before.
// Both must carry the service, the New York time, the office address and the checklist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { appointmentMessage, type AppointmentEmailKind } from "../src/lib/appointment-message";
import { APPOINTMENT_CHECKLIST } from "../src/lib/business";
import { DEFAULT_PROFILE, deriveBusiness } from "../src/lib/business-profile";
import { zonedTimeToUtc } from "../src/lib/business-time";

const BUSINESS = deriveBusiness(DEFAULT_PROFILE);
const SITE = "https://www.diall.dev";
const STARTS_AT = zonedTimeToUtc("2026-12-07", "09:00"); // Monday 9 AM in New York

const message = (kind: AppointmentEmailKind, name = "Ana Diall") =>
  appointmentMessage({ kind, service: "TAX_FILING", startsAt: STARTS_AT, name }, BUSINESS, SITE);

test("the confirmation carries the time, the address and what to bring", () => {
  const email = message("confirmation");
  assert.equal(email.subject, "Appointment booked: Dec 7, 2026 at 9:00 AM");
  for (const part of [
    "Hi Ana,",
    "We will call you to confirm the time",
    "Tax Filing",
    "Dec 7, 2026 at 9:00 AM (New York time)",
    BUSINESS.fullAddress,
    `${SITE}/faq#bring`,
    BUSINESS.phone,
    ...APPOINTMENT_CHECKLIST,
  ]) {
    assert.ok(email.text.includes(part), `text is missing: ${part}`);
  }
  assert.ok(email.html.includes(BUSINESS.fullAddress));
  assert.ok(email.html.includes(APPOINTMENT_CHECKLIST[0]!));
});

test("the reminder says the appointment is coming up and repeats the same details", () => {
  const email = message("reminder", "Ana Diall");
  assert.equal(email.subject, "Reminder: your appointment on Dec 7, 2026 at 9:00 AM");
  assert.ok(email.text.includes("Your appointment is coming up"));
  assert.ok(email.text.includes(BUSINESS.fullAddress));
  assert.ok(email.text.includes(APPOINTMENT_CHECKLIST.at(-1)!));
  assert.ok(!email.text.includes("We will call you to confirm the time"));
});

test("a missing name still gets a greeting, and names are escaped in the HTML", () => {
  assert.ok(message("confirmation", "   ").text.startsWith("Hi there,"));
  // The greeting uses the first word of the name, escaped.
  const html = appointmentMessage({ kind: "confirmation", service: "BUSINESS_TAX", startsAt: STARTS_AT, name: "<b>Zoë</b> Osei" }, BUSINESS, SITE).html;
  assert.ok(html.includes("Hi &lt;b&gt;Zoë&lt;/b&gt;,"));
  assert.ok(!html.includes("<b>Zoë</b>"));
});

test("saved details are escaped in the HTML body and left readable in the text body", () => {
  // A storefront address really can contain an ampersand, and nothing saved may become markup.
  const business = deriveBusiness({
    ...DEFAULT_PROFILE,
    address: { ...DEFAULT_PROFILE.address, line1: "123 E 149th St & <Grand Concourse>" },
  });
  const email = appointmentMessage({ kind: "confirmation", service: "TAX_FILING", startsAt: STARTS_AT, name: "Ana Diall" }, business, SITE);

  assert.ok(email.html.includes("&amp; &lt;Grand Concourse&gt;"), "the address is escaped where it is rendered");
  assert.ok(!email.html.includes("<Grand Concourse>"), "no markup survives from a saved address");
  assert.ok(email.text.includes("& <Grand Concourse>"), "the plain-text part is untouched");
});

test("each bookable service is named the way the site names it", () => {
  for (const [service, label] of [
    ["TAX_CONSULTATION", "Tax Consultation"],
    ["TAX_FILING", "Tax Filing"],
    ["BUSINESS_TAX", "Business Tax Services"],
  ] as const) {
    const email = appointmentMessage({ kind: "confirmation", service, startsAt: STARTS_AT, name: "Ana Diall" }, BUSINESS, SITE);
    assert.ok(email.text.includes(`Service: ${label}`), service);
    assert.ok(email.html.includes(label), service);
  }
});

test("a counter booking is confirmed in writing without promising a call first", () => {
  const email = appointmentMessage({ kind: "confirmation", service: "TAX_FILING", startsAt: STARTS_AT, name: "Ana Diall", confirmed: true }, BUSINESS, SITE);

  assert.ok(email.text.includes("Your appointment is booked and confirmed"), "a counter booking needs no confirmation call");
  assert.ok(!email.text.includes("We will call you to confirm"), "it is already agreed with the customer");
  assert.equal(email.subject, "Appointment booked: Dec 7, 2026 at 9:00 AM");
  // The same written details the website confirmation carries.
  for (const part of ["Dec 7, 2026 at 9:00 AM (New York time)", BUSINESS.fullAddress, BUSINESS.phone, ...APPOINTMENT_CHECKLIST]) {
    assert.ok(email.text.includes(part), `text is missing: ${part}`);
  }
});

test("the time shown is the New York wall clock in summer and in winter", () => {
  const at = (instant: string) =>
    appointmentMessage({ kind: "confirmation", service: "TAX_FILING", startsAt: new Date(instant), name: "Ana Diall" }, BUSINESS, SITE);

  // 13:00 UTC is 9 AM in July (EDT); 14:00 UTC is 9 AM in December (EST). A UTC-formatted email
  // would say 1 PM and 2 PM, and staff would read the wrong hour back to the customer.
  assert.equal(at("2026-07-06T13:00:00Z").subject, "Appointment booked: Jul 6, 2026 at 9:00 AM");
  assert.equal(at("2026-12-07T14:00:00Z").subject, "Appointment booked: Dec 7, 2026 at 9:00 AM");
  assert.ok(at("2026-07-06T13:00:00Z").text.includes("Jul 6, 2026 at 9:00 AM (New York time)"));
});
