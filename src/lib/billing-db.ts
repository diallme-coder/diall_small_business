import "server-only";
import type { PaymentMethod, Prisma } from "@prisma/client";
import { buildReceiptData, type ReceiptData } from "./billing";
import { db } from "./db";
import { nextNumber } from "./numbering";
import { stripe } from "./stripe";

type Tx = Prisma.TransactionClient;

export const invoiceDetailInclude = {
  items: { orderBy: { id: "asc" } },
  customer: true,
  receipt: true,
} satisfies Prisma.InvoiceInclude;

/** Receipt PDF data plus the owning customer, so the caller can check access. */
export async function loadReceiptForPdf(receiptId: string): Promise<{ customerId: string; data: ReceiptData } | null> {
  const receipt = await db.receipt.findUnique({
    where: { id: receiptId },
    include: { customer: true, invoice: { include: { items: { orderBy: { id: "asc" } } } } },
  });
  if (!receipt) return null;
  return {
    customerId: receipt.customerId,
    data: buildReceiptData({ ...receipt.invoice, customer: receipt.customer, receipt }),
  };
}

type Settlement = {
  invoiceId: string;
  method: PaymentMethod;
  stripePaymentIntentId?: string;
  cardSummary?: string | null;
  now?: Date;
};

/**
 * Marks an OPEN invoice PAID and issues its receipt. Run inside a transaction.
 * The conditional update means concurrent payments cannot both succeed.
 * Returns null when the invoice was not OPEN.
 */
export async function settleInvoice(tx: Tx, { invoiceId, method, stripePaymentIntentId, cardSummary, now = new Date() }: Settlement) {
  const claimed = await tx.invoice.updateMany({
    where: { id: invoiceId, status: "OPEN" },
    data: { status: "PAID", paymentMethod: method, paidAt: now, stripePaymentIntentId },
  });
  if (claimed.count === 0) return null;

  const invoice = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  return tx.receipt.create({
    data: {
      number: await nextNumber(tx, "RCT", now),
      invoiceId,
      customerId: invoice.customerId,
      amountCents: invoice.totalCents,
      currency: invoice.currency,
      paymentMethod: method,
      cardSummary: cardSummary ?? null,
      issuedAt: now,
    },
  });
}

/** Stops a customer paying online after staff settled or voided the invoice. Best effort: the session may already be finished. */
export async function expireCheckoutSession(sessionId: string | null): Promise<void> {
  if (!sessionId) return;
  try {
    await stripe().checkout.sessions.expire(sessionId);
  } catch (error) {
    console.warn(`Could not expire checkout session ${sessionId}:`, error instanceof Error ? error.message : error);
  }
}
