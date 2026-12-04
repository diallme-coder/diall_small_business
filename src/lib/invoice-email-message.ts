// The words of the invoice and receipt emails staff send from the billing pages. Pure, so tests can build
// one; the PDF attachment and sending live in src/app/actions/billing-email.ts.
import type { InvoiceStatus } from "@prisma/client";
import type { ReceiptTitle } from "./billing";
import type { Business } from "./business-profile";
import { escapeHtml } from "./escape-html";
import { formatCents } from "./money";

export type InvoiceEmailInput = {
  /** "Invoice", "Receipt", "Refund receipt" or "Void receipt", matching the attached PDF. */
  title: ReceiptTitle;
  number: string;
  /** The customer's full name; the greeting uses the first word. */
  customerName: string;
  business: Business;
  /** Negative on a refund or void receipt; the email quotes the amount as a positive sum. */
  totalCents: number;
  currency: string;
  /** The invoice's status, so a paid, refunded or void invoice is not left unexplained. */
  invoiceStatus?: InvoiceStatus;
  /** The dashboard URL for an open invoice, when the customer has a login. */
  payUrl?: string | null;
  /** An open invoice for a customer without a login: tell them to pay at the office instead. */
  payAtOffice?: boolean;
};

export type InvoiceEmail = { subject: string; text: string; html: string };

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** What the email says about an invoice that is no longer asking for money. */
function statusNoteFor(status: InvoiceStatus | undefined): string | null {
  if (status === "PAID") return "This invoice is paid in full.";
  if (status === "REFUNDED") return "This invoice has been refunded.";
  if (status === "VOID") return "This invoice has been voided.";
  return null;
}

/**
 * The original payment receipt stays available after a refund or void. Sent on its own it could read like a
 * fresh charge, so the cover note says the money was returned and that the reversal is a separate document.
 */
function reversedPaymentNote(status: InvoiceStatus | undefined): string | null {
  if (status === "REFUNDED") return "This is the receipt for your original payment. The invoice has since been refunded; the refund receipt is a separate document.";
  if (status === "VOID") return "This is the receipt for your original payment. The invoice has since been voided and the payment reversed; the void receipt is a separate document.";
  return null;
}

/** A short cover note for the attached invoice or receipt, with a payment line only for an open invoice. */
export function invoiceEmailMessage({
  title,
  number,
  customerName,
  business,
  totalCents,
  currency,
  invoiceStatus,
  payUrl,
  payAtOffice,
}: InvoiceEmailInput): InvoiceEmail {
  const firstName = firstNameOf(customerName);
  const total = formatCents(Math.abs(totalCents), currency);
  const subject = `${title} ${number} from ${business.name}`;
  const attached = `Attached is your ${title.toLowerCase()} ${number} from ${business.name} for ${total}.`;
  const payment = payUrl ? `You can pay it online in your dashboard: ${payUrl}` : payAtOffice ? "You can pay it at the office." : null;
  const statusNote = title === "Invoice" ? statusNoteFor(invoiceStatus) : title === "Receipt" ? reversedPaymentNote(invoiceStatus) : null;
  const help = `If you have any questions, call us at ${business.phone}.`;

  const text = [
    `Hi ${firstName},`,
    "",
    attached,
    ...(payment ? ["", payment] : []),
    ...(statusNote ? ["", statusNote] : []),
    "",
    help,
    "",
    "Thank you,",
    business.name,
  ].join("\n");

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0f1a2e;line-height:1.5">
<p>${escapeHtml(`Hi ${firstName},`)}</p>
<p>${escapeHtml(attached)}</p>
${payment ? (payUrl ? `<p><a href="${escapeHtml(payUrl)}" style="color:#1d3a6e;font-weight:600">Pay this invoice online</a></p>` : `<p>${escapeHtml(payment)}</p>`) : ""}
${statusNote ? `<p>${escapeHtml(statusNote)}</p>` : ""}
<p>${escapeHtml(help)}</p>
<p>Thank you,<br>${escapeHtml(business.name)}</p>
</div>`;

  return { subject, text, html };
}
