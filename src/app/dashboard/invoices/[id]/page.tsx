import { notFound } from "next/navigation";
import { InvoicePayAction } from "@/components/billing/InvoicePayAction";
import { PrintButton } from "@/components/billing/PrintButton";
import { PrintableReceipt } from "@/components/billing/PrintableReceipt";
import { ButtonLink, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { buildReceiptData } from "@/lib/billing";
import { invoiceDetailInclude } from "@/lib/billing-db";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  // Ownership is part of the query; void invoices are not shown to customers.
  const invoice = await db.invoice.findFirst({
    where: { id, customerId: user.customerId, status: { in: ["OPEN", "PAID"] } },
    include: invoiceDetailInclude,
  });
  if (!invoice) notFound();

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={invoice.receipt ? "Receipt" : "Invoice"}
          actions={
            <>
              {invoice.status === "OPEN" && <InvoicePayAction invoiceId={invoice.id} />}
              <PrintButton />
              {invoice.receipt && <ButtonLink href={`/api/receipts/${invoice.receipt.id}`} variant="secondary" prefetch={false}>Download receipt (PDF)</ButtonLink>}
              <ButtonLink href="/dashboard/invoices" variant="ghost">All invoices</ButtonLink>
            </>
          }
        />
      </div>
      <PrintableReceipt data={buildReceiptData(invoice)} />
    </>
  );
}
