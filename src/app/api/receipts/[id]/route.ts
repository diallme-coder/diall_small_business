import { getCurrentUser, isStaff } from "@/lib/auth";
import { logInput, logOutput } from "@/lib/activity";
import { loadReceiptForPdf } from "@/lib/billing-db";
import { contentDispositionName } from "@/lib/file-names";
import { jsonError } from "@/lib/http";
import { renderReceiptPdf } from "@/lib/pdf/receipt";
import { getBusiness } from "@/lib/business-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const { id } = await params;
  const receipt = await loadReceiptForPdf(id);
  // Not-yours and missing look the same so receipt ids cannot be probed.
  if (!receipt || (!isStaff(user) && receipt.customerId !== user.customerId)) {
    return jsonError(404, "Receipt not found.");
  }

  const pdf = await renderReceiptPdf(receipt.data, await getBusiness());
  await logOutput(user, "billing", "receipt.downloaded", `Downloaded receipt ${receipt.data.number}`, { type: "customer", id: receipt.customerId });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${contentDispositionName(receipt.data.number)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
