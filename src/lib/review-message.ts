// The words of the post-service review request. Pure, so tests and server code can build one; the sending
// lives in review-email.ts. Short on purpose: one thank-you, one link, and the phone number when something
// was wrong. Nothing is sold.
import type { Business } from "./business-profile";
import { escapeHtml } from "./escape-html";

export type ReviewMessageInput = {
  /** The name on the customer record. Only the first word is used, for the greeting. */
  name: string;
  business: Business;
  /** The saved Google review link: an https URL from business settings. */
  reviewsUrl: string;
};

export type ReviewMessage = { subject: string; text: string; html: string };

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** A short thank-you with the Google review link, sent once after an appointment or a paid invoice. */
export function reviewMessage({ name, business, reviewsUrl }: ReviewMessageInput): ReviewMessage {
  const firstName = firstNameOf(name);
  const subject = `How did we do, ${firstName}?`;
  const greeting = `Hi ${firstName},`;
  const thanks = `Thank you for choosing ${business.name}.`;
  const ask = "If we did a good job, a short Google review helps other people nearby find us. It takes a minute, and we read every one.";
  const fix = `If something was not right, call us at ${business.phone} and we will make it right.`;
  const why = "You're getting this because you were our customer.";

  const text = [greeting, "", thanks, "", ask, "", `Leave a review: ${reviewsUrl}`, "", fix, "", "Thank you,", business.name, "", why].join("\n");

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0f1a2e;line-height:1.5">
<p>${escapeHtml(greeting)}</p>
<p>${escapeHtml(thanks)}</p>
<p>${escapeHtml(ask)}</p>
<p><a href="${escapeHtml(reviewsUrl)}" style="display:inline-block;background:#12305a;color:#ffffff;padding:10px 18px;border-radius:8px;font-weight:600;text-decoration:none">Leave a Google review</a></p>
<p>${escapeHtml(fix)}</p>
<p>Thank you,<br>${escapeHtml(business.name)}</p>
<p style="color:#55606f;font-size:13px">${escapeHtml(why)}</p>
</div>`;

  return { subject, text, html };
}
