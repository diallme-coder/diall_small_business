// The checkout reuse rule: an invoice must never have two live payment pages, and a payer must return to
// the page of the flow that started their session.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutSessionDecision } from "../src/lib/billing";

const GUEST_SUCCESS = "https://www.diall.dev/access/token?paid={CHECKOUT_SESSION_ID}";
const DASHBOARD_SUCCESS = "https://www.diall.dev/dashboard/invoices?paid={CHECKOUT_SESSION_ID}";

const open = (successUrl: string) => ({ status: "open", url: "https://checkout.stripe.com/c/pay/abc", success_url: successUrl });

test("a missing session is replaced", () => {
  assert.equal(checkoutSessionDecision(null, GUEST_SUCCESS), "replace");
});

test("a finished session blocks a second payment", () => {
  assert.equal(checkoutSessionDecision({ status: "complete", url: null, success_url: GUEST_SUCCESS }, GUEST_SUCCESS), "blocked");
  assert.equal(checkoutSessionDecision({ status: "complete", url: "", success_url: DASHBOARD_SUCCESS }, GUEST_SUCCESS), "blocked");
});

test("an open session is reused only by the flow that created it", () => {
  // Stripe returns success_url exactly as configured, so the session-id placeholder is still in it.
  assert.equal(checkoutSessionDecision(open(GUEST_SUCCESS), GUEST_SUCCESS), "reuse");
  assert.equal(checkoutSessionDecision(open(DASHBOARD_SUCCESS), DASHBOARD_SUCCESS), "reuse");
  assert.equal(checkoutSessionDecision(open(DASHBOARD_SUCCESS), GUEST_SUCCESS), "replace");
  assert.equal(checkoutSessionDecision(open(GUEST_SUCCESS), DASHBOARD_SUCCESS), "replace");
});

test("an open session with no payment URL is replaced before it can be handed out", () => {
  assert.equal(checkoutSessionDecision({ status: "open", url: null, success_url: GUEST_SUCCESS }, GUEST_SUCCESS), "replace");
});

test("an expired or unreadable status is replaced", () => {
  assert.equal(checkoutSessionDecision({ status: "expired", url: null, success_url: GUEST_SUCCESS }, GUEST_SUCCESS), "replace");
  assert.equal(checkoutSessionDecision({ status: null, url: null, success_url: null }, GUEST_SUCCESS), "replace");
});
