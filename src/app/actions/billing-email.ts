"use server";

import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { logOutput } from "@/lib/activity";
import { requireStaff } from "@/lib/auth";
import { buildInvoiceData, buildReceiptData, canPayOnline, receiptForKind, receiptsFor } from "@/lib/billing";
import { invoiceDetailInclude } from "@/lib/billing-db";
import { getBusiness } from "@/lib/business-settings";
import { customerDisplayName } from "@/lib/customers";
import { db } from "@/lib/db";
import { emailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site-url";
import { contentDispositionName } from "@/lib/file-names";
import { invoiceEmailMessage } from "@/lib/invoice-email-message";
import { renderReceiptPdf } from "@/lib/pdf/receipt";
import { paymentsEnabled } from "@/lib/stripe";

const emailSchema = z.object({
  invoiceId: z.string().min(1),
  /** "invoice" sends the bill; "receipt" sends the payment, refund or void receipt that exists now. */
  document: z.enum(["invoice", "receipt"]),
  /** Which receipt to send when the invoice has both: the original payment or its refund/void reversal. */
  receiptKind: z.enum(["PAYMENT", "REVERSAL"]).optional(),
});

/**
 * Emails an invoice or receipt PDF to the customer on file, through the same Resend helper as the other
 * transactional mail. Staff only; the server rebuilds the PDF from the database, so the attachment is always
 * the current document. Emailing changes nothing in the books and can be repeated.
 */
export async function emailInvoiceDocumentAction(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid request.");
  const { invoiceId, document, receiptKind } = parsed.data;

  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    // The login decides whether the email can send the customer to pay online.
    include: { ...invoiceDetailInclude, customer: { include: { user: { select: { id: true } } } } },
  });
  if (!invoice) return fail("Invoice not found.");
  const email = invoice.customer.email;
  if (!email) return fail("This customer has no email address on file, so there is nowhere to send it.");
  if (!emailConfigured()) return fail("Email is not set up yet, so nothing was sent.");

  const { payment } = receiptsFor(invoice.receipts);
  // Staff choose which receipt to send after a refund or void; without a choice the page's current one goes.
  const selectedReceipt = receiptForKind(invoice.receipts, receiptKind);
  if (document === "receipt" && !selectedReceipt) {
    return fail(receiptKind === "REVERSAL" ? "This invoice has no refund or void receipt yet." : "This invoice has no receipt yet. Record a payment first.");
  }

  try {
    const business = await getBusiness();
    const data = document === "invoice" ? buildInvoiceData(invoice, payment) : buildReceiptData(invoice, selectedReceipt, payment?.number ?? null);
    const pdf = await renderReceiptPdf(data, business);
    const onlinePayment = document === "invoice" && canPayOnline(invoice, Boolean(invoice.customer.user), paymentsEnabled());
    const sent = await sendEmail({
      to: email,
      ...invoiceEmailMessage({
        title: data.title,
        number: data.number,
        customerName: customerDisplayName(invoice.customer),
        business,
        totalCents: data.totalCents,
        currency: data.currency,
        invoiceStatus: invoice.status,
        payUrl: onlinePayment ? `${siteUrl()}/dashboard/invoices` : null,
        payAtOffice: document === "invoice" && invoice.status === "OPEN" && !onlinePayment,
      }),
      replyTo: business.email,
      attachments: [{ filename: `${contentDispositionName(data.number)}.pdf`, content: Buffer.from(pdf).toString("base64") }],
    });
    if (!sent.sent) return fail(sent.reason);

    await logOutput(staff, "billing", document === "receipt" ? "receipt.emailed" : "invoice.emailed", `Emailed ${data.title.toLowerCase()} ${data.number} to ${email}`, {
      type: "invoice",
      id: invoice.id,
    });
    return ok(undefined, `${data.title} emailed to ${email}.`);
  } catch (error) {
    console.error("Billing email: could not prepare or send the document", error instanceof Error ? error.message : error);
    return fail("The document could not be prepared, so nothing was sent.");
  }
}
