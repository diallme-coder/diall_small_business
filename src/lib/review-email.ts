import "server-only";
import { after } from "next/server";
import { getBusiness } from "./business-settings";
import { customerDisplayName } from "./customers";
import { db } from "./db";
import { emailConfigured, sendEmail } from "./email";
import { reviewMessage } from "./review-message";

export type ReviewTarget = { kind: "invoice"; id: string } | { kind: "appointment"; id: string };

type ReviewCustomer = { id: string; firstName: string; lastName: string; email: string | null; deletedAt: Date | null; lastReviewRequestAt: Date | null };

type ReviewRecord = { reviewRequestedAt: Date | null; customer: ReviewCustomer };

/** One ask per customer in this window, however many invoices and appointments the visit produced. */
const REVIEW_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Asks for a Google review after the service: once per paid invoice or completed appointment, and after the
 * action that triggered it has answered, so Resend never holds up a counter or a webhook. Nothing is sent
 * without a saved reviews link, a live customer address or a configured mail service, and an address that
 * opted out of the newsletter is left alone. The markers are claimed before the send, so a webhook retry, a
 * second click, or paying an invoice after completing the appointment cannot ask twice; a failure releases
 * them. The ask is tied to one service, so it is not a newsletter and carries no marketing list.
 */
export function sendReviewRequest(target: ReviewTarget): void {
  after(async () => {
    let claimedRecord = false;
    let claimedCustomer = false;
    let customer: ReviewCustomer | null = null;

    try {
      const business = await getBusiness();
      if (!business.googleReviewsUrl || !emailConfigured()) return;

      const record = await loadReviewRecord(target);
      if (!record?.customer.email || record.customer.deletedAt || record.reviewRequestedAt) return;
      customer = record.customer;

      // The same opt-out the newsletter uses, by address: if they unsubscribed there, they get no ask here.
      const subscriber = await db.newsletterSubscriber.findUnique({
        where: { email: record.customer.email },
        select: { unsubscribedAt: true },
      });
      if (subscriber?.unsubscribedAt) return;

      if ((await claimReview(target)) === 0) return;
      claimedRecord = true;

      // The customer cooldown is the "once per visit" rule: completing an appointment and taking payment
      // are separate actions, and only the first one to get here sends.
      const askedAt = new Date();
      const claimed = await db.customer.updateMany({
        where: {
          id: record.customer.id,
          OR: [{ lastReviewRequestAt: null }, { lastReviewRequestAt: { lt: new Date(askedAt.getTime() - REVIEW_COOLDOWN_MS) } }],
        },
        data: { lastReviewRequestAt: askedAt },
      });
      if (claimed.count === 0) {
        await releaseClaims(target, customer, claimedRecord, claimedCustomer);
        return;
      }
      claimedCustomer = true;

      const sent = await sendEmail({
        to: record.customer.email,
        ...reviewMessage({ name: customerDisplayName(record.customer), business, reviewsUrl: business.googleReviewsUrl }),
        replyTo: business.email,
      });
      if (!sent.sent) await releaseClaims(target, customer, claimedRecord, claimedCustomer);
    } catch (error) {
      // A throw after the claim must not leave the record marked asked when nothing went out. Put both
      // markers back; if even that fails, say so instead of escaping the callback.
      try {
        await releaseClaims(target, customer, claimedRecord, claimedCustomer);
      } catch (releaseError) {
        console.error("Review request: could not release the claim", releaseError instanceof Error ? releaseError.message : releaseError);
      }
      console.error("Review request: could not send", error instanceof Error ? error.message : error);
    }
  });
}

/** Only a paid invoice or a completed appointment is a service worth asking about. */
function loadReviewRecord(target: ReviewTarget): Promise<ReviewRecord | null> {
  const select = {
    reviewRequestedAt: true,
    customer: {
      select: { id: true, firstName: true, lastName: true, email: true, deletedAt: true, lastReviewRequestAt: true },
    },
  };
  return target.kind === "invoice"
    ? db.invoice.findFirst({ where: { id: target.id, status: "PAID" }, select })
    : db.appointment.findFirst({ where: { id: target.id, status: "COMPLETED" }, select });
}

/** Claims the record marker atomically; 0 means another run already asked. */
async function claimReview(target: ReviewTarget): Promise<number> {
  const now = new Date();
  const claimed =
    target.kind === "invoice"
      ? await db.invoice.updateMany({ where: { id: target.id, status: "PAID", reviewRequestedAt: null }, data: { reviewRequestedAt: now } })
      : await db.appointment.updateMany({ where: { id: target.id, status: "COMPLETED", reviewRequestedAt: null }, data: { reviewRequestedAt: now } });
  return claimed.count;
}

/** Puts back whatever this run claimed, so the record is not left marked asked when nothing went out. */
async function releaseClaims(target: ReviewTarget, customer: ReviewCustomer | null, claimedRecord: boolean, claimedCustomer: boolean): Promise<void> {
  if (claimedRecord) {
    const cleared = { reviewRequestedAt: null };
    if (target.kind === "invoice") await db.invoice.updateMany({ where: { id: target.id }, data: cleared });
    else await db.appointment.updateMany({ where: { id: target.id }, data: cleared });
  }
  if (claimedCustomer && customer) {
    await db.customer.updateMany({ where: { id: customer.id }, data: { lastReviewRequestAt: customer.lastReviewRequestAt } });
  }
}
