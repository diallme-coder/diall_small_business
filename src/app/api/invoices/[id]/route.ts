import { apiUser, isStaff } from "@/lib/auth";
import { logOutput } from "@/lib/activity";
import { getBusiness } from "@/lib/business-settings";
import { loadInvoiceForPdf } from "@/lib/billing-db";
import { contentDispositionName } from "@/lib/file-names";
import { jsonError } from "@/lib/http";
import { renderReceiptPdf } from "@/lib/pdf/receipt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The invoice PDF, for staff and for the customer who owns it. Void invoices stay staff-only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await apiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const { id } = await params;
  const invoice = await loadInvoiceForPdf(id);
  // Not-yours and missing look the same so invoice ids cannot be probed.
  if (!invoice || (!isStaff(user) && (invoice.customerId !== user.customerId || invoice.status === "VOID"))) {
    return jsonError(404, "Invoice not found.");
  }

  const pdf = await renderReceiptPdf(invoice.data, await getBusiness());
  await logOutput(user, "billing", "invoice.downloaded", `Downloaded invoice ${invoice.data.number}`, { type: "invoice", id });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${contentDispositionName(invoice.data.number)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
