import type { Metadata } from "next";
import { Badge, Card, EmptyState, PageHeader, TableWrap } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatBusinessDate } from "@/lib/business-time";
import { DOCUMENT_CATEGORY, DOCUMENT_STATUS, RETURN_TYPE } from "@/lib/status-display";
import { UploadPortal } from "@/components/documents/UploadPortal";
import { DeleteDocumentButton } from "@/components/documents/DeleteDocumentButton";
import { TaxReturnTimeline } from "@/components/documents/TaxReturnTimeline";

export const metadata: Metadata = { title: "My documents" };
export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const user = await requireUser();
  const [documents, taxReturns] = await Promise.all([
    db.document.findMany({
      where: { customerId: user.customerId, status: { in: ["RECEIVED", "REVIEWED", "REJECTED"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, category: true, taxYear: true, fileName: true, status: true, reviewNote: true, uploadedAt: true },
    }),
    db.taxReturn.findMany({
      where: { customerId: user.customerId },
      orderBy: [{ taxYear: "desc" }, { createdAt: "desc" }],
      select: { id: true, taxYear: true, returnType: true, status: true },
    }),
  ]);

  return (
    <div className="space-y-10">
      <PageHeader title="My documents" description="Upload your tax documents and follow the progress of your return." />

      <section aria-labelledby="upload-heading" className="space-y-3">
        <h2 id="upload-heading" className="text-xl font-bold text-ink">Upload documents</h2>
        <UploadPortal />
      </section>

      <section aria-labelledby="returns-heading" className="space-y-3">
        <h2 id="returns-heading" className="text-xl font-bold text-ink">My tax returns</h2>
        {taxReturns.length === 0 ? (
          <EmptyState title="No tax return started yet">Once the office opens your return, you will see its progress here.</EmptyState>
        ) : (
          taxReturns.map((r) => (
            <Card key={r.id} className="space-y-3">
              <p className="font-semibold text-ink">{r.taxYear} · {RETURN_TYPE[r.returnType].label} return</p>
              <TaxReturnTimeline status={r.status} />
            </Card>
          ))
        )}
      </section>

      <section aria-labelledby="files-heading" className="space-y-3">
        <h2 id="files-heading" className="text-xl font-bold text-ink">Uploaded files</h2>
        {documents.length === 0 ? (
          <EmptyState title="No documents uploaded yet" />
        ) : (
          <TableWrap>
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-ink">
                <tr>
                  <th scope="col" className="p-3">Type</th>
                  <th scope="col" className="p-3">Year</th>
                  <th scope="col" className="p-3">File</th>
                  <th scope="col" className="p-3">Status</th>
                  <th scope="col" className="p-3">Uploaded</th>
                  <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {documents.map((d) => (
                  <tr key={d.id}>
                    <td className="p-3">{DOCUMENT_CATEGORY[d.category].label}</td>
                    <td className="p-3">{d.taxYear ?? "—"}</td>
                    <td className="max-w-56 break-all p-3">{d.fileName}</td>
                    <td className="p-3">
                      <Badge tone={DOCUMENT_STATUS[d.status].tone}>{DOCUMENT_STATUS[d.status].label}</Badge>
                      {d.reviewNote && <p className="mt-1 text-ink-muted">{d.reviewNote}</p>}
                    </td>
                    <td className="p-3">{d.uploadedAt ? formatBusinessDate(d.uploadedAt) : "—"}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <a href={`/api/documents/${d.id}/download`} className="inline-flex min-h-11 items-center px-3 font-semibold text-navy underline">Download</a>
                        {d.status === "RECEIVED" && <DeleteDocumentButton documentId={d.id} fileName={d.fileName} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>
    </div>
  );
}
