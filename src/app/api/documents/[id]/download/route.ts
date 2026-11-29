import { getCurrentUser } from "@/lib/auth";
import { logInput, logOutput } from "@/lib/activity";
import { clientIp } from "@/lib/rate-limit";
import { openObject } from "@/lib/file-storage";
import { contentDispositionName } from "@/lib/file-names";
import { jsonError } from "@/lib/http";
import { findAccessibleDocument, logDocumentAction } from "@/lib/documents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Streams a private document to a signed-in user who may see it. The file has no public link of its own. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const doc = await findAccessibleDocument(user, id);
  if (!doc || (doc.status !== "RECEIVED" && doc.status !== "REVIEWED")) return jsonError(404, "Document not found.");

  const stream = await openObject(doc.storageKey);
  if (!stream) return jsonError(404, "Document not found.");

  // Log before sending any bytes so every download has an audit row.
  await logDocumentAction(doc.id, user.id, "DOWNLOAD_URL_ISSUED", await clientIp());
  await logOutput(user, "documents", "document.downloaded", `Downloaded the document "${doc.fileName}"`, { type: "customer", id: doc.customerId });
  return new Response(stream, {
    headers: {
      "Content-Type": doc.contentType,
      "Content-Disposition": `attachment; filename="${contentDispositionName(doc.fileName)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
