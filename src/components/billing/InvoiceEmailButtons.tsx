"use client";

import { emailInvoiceDocumentAction } from "@/app/actions/billing-email";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

type DocumentKind = "invoice" | "receipt";

/**
 * Staff buttons that send the invoice or the receipt PDF to the customer on file. The receipt button only
 * appears once a payment exists; a refunded or voided invoice sends its reversal under the right name.
 */
export function InvoiceEmailButtons({
  invoiceId,
  customerEmail,
  receiptTitle,
  showMissingEmailHint = true,
}: {
  invoiceId: string;
  customerEmail: string | null;
  receiptTitle: string | null;
  /** The billing list suppresses the per-row hint; the detail page has room for it. */
  showMissingEmailHint?: boolean;
}) {
  const { pending, result, run } = useActionRunner((input: { document: DocumentKind }) => emailInvoiceDocumentAction(input));

  function send(document: DocumentKind) {
    const label = document === "invoice" ? "invoice" : (receiptTitle?.toLowerCase() ?? "receipt");
    if (window.confirm(`Email the ${label} to ${customerEmail}?`)) run({ document });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" disabled={pending || !customerEmail} title={!customerEmail ? "No email address on file" : undefined} onClick={() => send("invoice")}>
          Email invoice
        </Button>
        {receiptTitle && (
          <Button
            type="button"
            variant="secondary"
            disabled={pending || !customerEmail}
            title={!customerEmail ? "No email address on file" : undefined}
            onClick={() => send("receipt")}
          >
            Email {receiptTitle.toLowerCase()}
          </Button>
        )}
        {!customerEmail && (
          <span className="text-sm text-ink-muted">
            {showMissingEmailHint ? "Add an email address to this customer to send documents." : "No email on file."}
          </span>
        )}
      </div>
      <ActionNotice result={result} />
    </div>
  );
}
