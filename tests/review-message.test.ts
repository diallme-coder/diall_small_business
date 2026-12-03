// The post-service review request: short, in the site's voice, with the saved Google review link and the
// office phone for anything that went wrong.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewMessage } from "../src/lib/review-message";
import { DEFAULT_PROFILE, deriveBusiness } from "../src/lib/business-profile";

const BUSINESS = deriveBusiness(DEFAULT_PROFILE);
const REVIEWS = "https://g.page/r/example/review";

test("the review request uses the first name, the saved link and the office phone", () => {
  const email = reviewMessage({ name: "Ana Diall", business: BUSINESS, reviewsUrl: REVIEWS });
  assert.equal(email.subject, "How did we do, Ana?");
  for (const part of ["Hi Ana,", BUSINESS.name, REVIEWS, BUSINESS.phone, "You're getting this because you were our customer."]) {
    assert.ok(email.text.includes(part), `text is missing: ${part}`);
  }
  assert.ok(email.html.includes("because you were our customer."), "the HTML says why the email arrived");
  assert.ok(email.html.includes(`href="${REVIEWS}"`), "the button points at the saved review link");
  assert.ok(email.html.includes(BUSINESS.phone));
});

test("a missing name still gets a greeting, and saved text is escaped in the HTML", () => {
  assert.ok(reviewMessage({ name: "  ", business: BUSINESS, reviewsUrl: REVIEWS }).text.startsWith("Hi there,"));

  const email = reviewMessage({
    name: "<b>Zoë</b> Osei",
    business: { ...BUSINESS, name: "Diall & Co" },
    reviewsUrl: `${REVIEWS}?utm=1&x=2`,
  });
  assert.ok(email.html.includes("Hi &lt;b&gt;Zoë&lt;/b&gt;,"));
  assert.ok(!email.html.includes("<b>Zoë</b>"), "no markup survives from a saved name");
  assert.ok(email.html.includes("Diall &amp; Co"));
  assert.ok(email.html.includes("utm=1&amp;x=2"), "the link is escaped where it is rendered");
  assert.ok(email.text.includes("Diall & Co"));
});
