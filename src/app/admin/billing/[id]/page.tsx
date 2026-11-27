import { notFound } from "next/navigation";
import { InvoiceActions } from "@/components/billing/InvoiceActions";
import { PrintButton } from "@/components/billing/PrintButton";
import { PrintableReceipt } from "@/components/billing/PrintableReceipt";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { ButtonLink, Notice, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { buildReceiptData } from "@/lib/billing";
import { invoiceDetailInclude } from "@/lib/billing-db";
import { customerDisplayName } from "@/lib/customers";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const invoice = await db.invoice.findUnique({
    where: { id },
    include: { ...invoiceDetailInclude, customer: { include: { user: { select: { id: true } } } } },
  });
  if (!invoice) notFound();

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={`Invoice ${invoice.number}`}
          description={customerDisplayName(invoice.customer)}
          actions={
            <>
              <StatusBadge status={invoice.status} />
              <PrintButton />
              {invoice.receipt && <ButtonLink href={`/api/receipts/${invoice.receipt.id}`} variant="secondary" prefetch={false}>Download PDF</ButtonLink>}
              <ButtonLink href="/admin/billing" variant="ghost">All invoices</ButtonLink>
            </>
          }
        />
        {invoice.status === "OPEN" && (
          <div className="mb-6 space-y-3">
            {!invoice.customer.user && (
              <Notice tone="warning">
                This customer has no online login yet, so they cannot pay online. They can sign up with {invoice.customer.email ?? "the email on their record (none saved)"}, or you can record an in-store payment.
              </Notice>
            )}
            <InvoiceActions invoiceId={invoice.id} />
          </div>
        )}
        {invoice.status === "VOID" && <p className="mb-6 text-sm text-ink-muted">This invoice was voided and can no longer be paid.</p>}
      </div>
      <PrintableReceipt data={buildReceiptData(invoice)} />
    </>
  );
}
