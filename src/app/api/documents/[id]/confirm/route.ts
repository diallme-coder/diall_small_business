import { logInput } from "@/lib/activity";
import { apiUser } from "@/lib/auth";
import { confirmDocumentUpload } from "@/lib/document-upload";
import { findAccessibleDocument } from "@/lib/documents";
import { jsonError, jsonResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await apiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const doc = await findAccessibleDocument(user, id);
  if (!doc) return jsonError(404, "Document not found.");

  const outcome = await confirmDocumentUpload(doc, user.id);
  if (!outcome.ok) return jsonError(outcome.status, outcome.error);
  if (outcome.confirmed) {
    await logInput(user, "documents", "document.uploaded", `Uploaded the document "${doc.fileName}"`, { type: "customer", id: doc.customerId });
  }
  return jsonResponse({ status: "RECEIVED" });
}
