import { logView } from "@/lib/activity";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { customerDisplayName } from "@/lib/customers";
import { formatBusinessDateTime } from "@/lib/business-time";
import { DOCUMENT_CATEGORY, DOCUMENT_STATUS, RETURN_TYPE } from "@/lib/status-display";
import { UploadPortal } from "@/components/documents/UploadPortal";
import { DeleteDocumentButton } from "@/components/documents/DeleteDocumentButton";
import { GuestLinkPanel } from "@/components/guest-links/GuestLinkPanel";
import { TaxReturnTimeline } from "@/components/documents/TaxReturnTimeline";
import { CreateTaxReturnForm, ReviewDocumentForm, TaxReturnStatusForm } from "@/components/documents/StaffForms";

export const metadata: Metadata = { title: "Tax client" };
export const dynamic = "force-dynamic";

export default async function TaxClientPage({ params }: { params: Promise<{ customerId: string }> }) {
  const staff = await requireStaff();
  const { customerId } = await params;
  const customer = await db.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: {
      id: true, firstName: true, lastName: true, email: true, phone: true,
      documents: {
        where: { status: { in: ["RECEIVED", "REVIEWED", "REJECTED"] } },
        orderBy: { createdAt: "desc" },
        select: { id: true, category: true, taxYear: true, fileName: true, status: true, reviewNote: true, uploadedAt: true, guestLinkId: true },
      },
      taxReturns: { orderBy: [{ taxYear: "desc" }, { createdAt: "desc" }] },
    },
  });
  if (!customer) notFound();
  await logView(staff, "tax", "tax_client.viewed", `Opened the tax documents and returns of ${customerDisplayName(customer)}`, { type: "customer", id: customer.id });

  return (
    <div className="space-y-10">
      <PageHeader
        title={customerDisplayName(customer)}
        description={[customer.email, customer.phone].filter(Boolean).join(" · ")}
        actions={<Link href="/admin/tax-clients" className="font-semibold text-navy underline">All tax clients</Link>}
      />

      <GuestLinkPanel customerId={customer.id} />

      <section aria-labelledby="returns-heading" className="space-y-3">
        <h2 id="returns-heading" className="text-xl font-bold text-ink">Tax returns</h2>
        {customer.taxReturns.length === 0 && <EmptyState title="No tax returns yet" />}
        {customer.taxReturns.map((r) => (
          <Card key={r.id} className="space-y-3">
            <p className="font-semibold text-ink">{r.taxYear} · {RETURN_TYPE[r.returnType].label}</p>
            <TaxReturnTimeline status={r.status} filedAt={r.filedAt} />
            <TaxReturnStatusForm taxReturnId={r.id} status={r.status} staffNote={r.staffNote} />
          </Card>
        ))}
        <Card>
          <h3 className="mb-3 font-semibold text-ink">Add a tax return</h3>
          <CreateTaxReturnForm customerId={customer.id} />
        </Card>
      </section>

      <section aria-labelledby="docs-heading" className="space-y-3">
        <h2 id="docs-heading" className="text-xl font-bold text-ink">Documents</h2>
        {customer.documents.length === 0 && <EmptyState title="No documents uploaded yet" />}
        {customer.documents.map((d) => (
          <Card key={d.id} className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="break-all font-semibold text-ink">{d.fileName}</p>
                <p className="text-sm text-ink-muted">
                  {DOCUMENT_CATEGORY[d.category].label}{d.taxYear ? ` · ${d.taxYear}` : ""}{d.uploadedAt ? ` · uploaded ${formatBusinessDateTime(d.uploadedAt)}` : ""}
                </p>
                {d.reviewNote && <p className="mt-1 text-sm text-ink-muted">Note: {d.reviewNote}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Badge tone={DOCUMENT_STATUS[d.status].tone}>{DOCUMENT_STATUS[d.status].label}</Badge>
                {d.guestLinkId && <Badge tone="info">Secure link upload</Badge>}
                <a href={`/api/documents/${d.id}/download`} className="inline-flex min-h-11 items-center px-3 font-semibold text-navy underline">Download</a>
                <DeleteDocumentButton documentId={d.id} fileName={d.fileName} />
              </div>
            </div>
            <ReviewDocumentForm documentId={d.id} />
          </Card>
        ))}
      </section>

      <section aria-labelledby="upload-heading" className="space-y-3">
        <h2 id="upload-heading" className="text-xl font-bold text-ink">Upload for this client</h2>
        <UploadPortal customerId={customer.id} />
      </section>
    </div>
  );
}
