import type Stripe from "stripe";
import { formatCardSummary } from "@/lib/billing";
import { settleInvoice } from "@/lib/billing-db";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { jsonError, jsonResponse } from "@/lib/http";
import { stripe } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Brand and last four digits only; a lookup failure must not block recording the payment. */
async function cardSummaryFor(paymentIntentId: string | null): Promise<string | null> {
  if (!paymentIntentId) return null;
  try {
    const intent = await stripe().paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
    const charge = intent.latest_charge;
    const card = typeof charge === "object" && charge ? charge.payment_method_details?.card : null;
    return card ? formatCardSummary(card.brand ?? "card", card.last4 ?? "") : null;
  } catch (error) {
    console.error(`Stripe webhook: could not read card details for ${paymentIntentId}:`, error);
    return null;
  }
}

async function recordPaidSession(event: Stripe.Event, session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid") return; // Async methods report success in a later event.

  const invoiceId = session.metadata?.invoiceId;
  const invoice = invoiceId ? await db.invoice.findUnique({ where: { id: invoiceId } }) : null;
  if (!invoice) {
    console.error(`Stripe webhook: ${event.id} has no matching invoice (metadata.invoiceId=${invoiceId ?? "missing"}).`);
    return;
  }
  // Compare against our own record; never mark paid on an amount we did not bill.
  if (session.amount_total !== invoice.totalCents || session.currency !== invoice.currency) {
    console.error(`Stripe webhook: ${event.id} amount mismatch for ${invoice.number}: session ${session.amount_total} ${session.currency}, invoice ${invoice.totalCents} ${invoice.currency}.`);
    return;
  }

  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const cardSummary = await cardSummaryFor(paymentIntentId);

  // Event record and payment commit together: a failure rolls both back so Stripe's retry reprocesses it.
  const settled = await db.$transaction(async (tx) => {
    const recorded = await tx.stripeEvent.createMany({ data: [{ id: event.id, type: event.type }], skipDuplicates: true });
    if (recorded.count === 0) return false; // Already processed.

    const receipt = await settleInvoice(tx, {
      invoiceId: invoice.id,
      method: "STRIPE",
      stripePaymentIntentId: paymentIntentId ?? undefined,
      cardSummary,
    });
    if (!receipt) console.error(`Stripe webhook: ${event.id} paid ${invoice.number}, which is no longer open. Refund may be needed.`);
    return true;
  });
  if (settled) {
    await logActivity({ actor: "system", kind: "input", area: "billing", action: "invoice.paid_online", summary: `Online card payment received for invoice ${invoice.number}`, target: { type: "invoice", id: invoice.id } });
  }
}

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return jsonError(400, "Missing signature.");

  const rawBody = await req.text(); // Signature verification needs the exact bytes.
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(rawBody, signature, env("stripe").STRIPE_WEBHOOK_SECRET);
  } catch {
    return jsonError(400, "Invalid signature.");
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await recordPaidSession(event, event.data.object);
  }
  return jsonResponse({ received: true });
}
