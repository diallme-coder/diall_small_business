import "server-only";
import { logActivity } from "./activity";
import { getBusiness } from "./business-settings";
import { sendEmail } from "./email";
import { siteUrl } from "./site-url";
import { unsettledPaymentMessage, type UnsettledPayment } from "./billing-alert-message";

/**
 * Records the payment a person has to look at and emails the business address, so a checkout that could not
 * be put on an invoice is not only a line in the server log. Never throws: the webhook still has to answer
 * Stripe, and the Stripe dashboard stays the fallback when no email service is set up.
 */
export async function alertUnsettledPayment(issue: UnsettledPayment): Promise<void> {
  const business = await getBusiness();
  await logActivity({
    actor: "system",
    kind: "input",
    area: "billing",
    action: "invoice.payment_unsettled",
    summary: `Online payment ${issue.eventId} needs a look: ${issue.detail}`,
    target: issue.invoiceId ? { type: "invoice", id: issue.invoiceId } : undefined,
  });

  let message: ReturnType<typeof unsettledPaymentMessage>;
  try {
    message = unsettledPaymentMessage(issue, business, siteUrl());
  } catch (error) {
    console.error("Billing alert: could not build the owner email", error instanceof Error ? error.message : error);
    return;
  }
  const outcome = await sendEmail({ to: business.email, ...message, replyTo: business.email });
  if (!outcome.sent) console.warn(`Owner alert for Stripe event ${issue.eventId} was not emailed: ${outcome.reason}`);
}
