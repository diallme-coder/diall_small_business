import "server-only";
import Stripe from "stripe";
import type { Prisma } from "@prisma/client";
import { checkoutSessionDecision, formatTaxRatePercent } from "./billing";
import { db } from "./db";
import { stripe } from "./stripe";

export const checkoutInvoiceInclude = { items: { orderBy: { id: "asc" } } } satisfies Prisma.InvoiceInclude;

export type CheckoutInvoice = Prisma.InvoiceGetPayload<{ include: typeof checkoutInvoiceInclude }>;

export type CheckoutStart =
  | { ok: true; url: string }
  | { ok: false; status: number; error: string };

/** Ownership is part of the query: another customer's invoice looks like a missing one. */
export function findInvoiceForCustomer(invoiceId: string, customerId: string): Promise<CheckoutInvoice | null> {
  return db.invoice.findFirst({ where: { id: invoiceId, customerId }, include: checkoutInvoiceInclude });
}

/** The invoice's stored session, or null when Stripe no longer knows it. */
async function findExistingSession(sessionId: string | null) {
  if (!sessionId) return null;
  try {
    return await stripe().checkout.sessions.retrieve(sessionId);
  } catch (error) {
    // Only "no such session" means gone; any other Stripe failure must not start a second payment page.
    if (error instanceof Stripe.errors.StripeError && error.code === "resource_missing") return null;
    throw error;
  }
}

/**
 * True when no live page remains under this id: expired now, already finished, or unknown to Stripe.
 * A failure to confirm it is closed answers false, because a second live page could take a second payment.
 */
async function closeOpenSession(sessionId: string): Promise<boolean> {
  try {
    await stripe().checkout.sessions.expire(sessionId);
    return true;
  } catch {
    // expire() throws when the session already finished or expired; only a still-open one blocks us.
    try {
      return (await stripe().checkout.sessions.retrieve(sessionId)).status !== "open";
    } catch {
      return false;
    }
  }
}

/**
 * Starts (or reuses) the Stripe Checkout page for an invoice. The caller has already proved that the
 * invoice is open and that this person may pay it; the success and cancel URLs are supplied by that flow.
 */
export async function startInvoiceCheckout(
  invoice: CheckoutInvoice,
  { customerEmail, successUrl, cancelUrl }: { customerEmail: string | null; successUrl: string; cancelUrl: string },
): Promise<CheckoutStart> {
  try {
    const existing = await findExistingSession(invoice.stripeCheckoutSessionId);
    const decision = checkoutSessionDecision(existing, successUrl);
    if (decision === "blocked") return { ok: false, status: 409, error: "A payment for this invoice is already being processed." };
    // Reuse a session only for the flow that created it: a session started from the dashboard returns
    // the payer to the dashboard, which a guest cannot open, and the reverse strands a signed-in customer.
    if (decision === "reuse" && existing?.url) return { ok: true, url: existing.url };
    // One invoice never gets two live payment pages: close the other flow's session before replacing it,
    // so an older tab cannot take a second payment or leave the return banner pointing at it.
    if (existing?.status === "open" && !(await closeOpenSession(existing.id))) {
      return { ok: false, status: 502, error: "Could not start a new payment page. Please try again in a moment." };
    }

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = invoice.items.map((item) => ({
      quantity: item.quantity,
      price_data: { currency: invoice.currency, unit_amount: item.unitAmountCents, product_data: { name: item.description } },
    }));
    // The tax is its own line so the amount Stripe charges is the invoice total the webhook checks it against.
    if (invoice.taxCents > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: invoice.currency,
          unit_amount: invoice.taxCents,
          product_data: { name: `Sales tax (${formatTaxRatePercent(invoice.taxRatePpm)}%)` },
        },
      });
    }

    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: lineItems,
        customer_email: customerEmail ?? undefined,
        client_reference_id: invoice.id,
        metadata: { invoiceId: invoice.id },
        payment_intent_data: { metadata: { invoiceId: invoice.id } },
        success_url: successUrl,
        cancel_url: cancelUrl,
      },
      // Keyed on the session being replaced: concurrent clicks share one new session, a later replacement gets a fresh key.
      { idempotencyKey: `checkout-${invoice.id}-${invoice.stripeCheckoutSessionId ?? "first"}` },
    );
    if (!session.url) return { ok: false, status: 502, error: "Could not start checkout." };

    await db.invoice.update({ where: { id: invoice.id }, data: { stripeCheckoutSessionId: session.id } });
    return { ok: true, url: session.url };
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeError)) throw error;
    console.error(`Checkout: Stripe error for ${invoice.number}:`, error.code ?? error.message);
    return { ok: false, status: 502, error: "Payment service is unavailable. Please try again in a moment." };
  }
}
