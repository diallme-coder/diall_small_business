import { db } from "@/lib/db";
import { logInput, logOutput } from "@/lib/activity";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { clientIp } from "@/lib/rate-limit";
import { deleteObject } from "@/lib/file-storage";
import { jsonError, jsonResponse } from "@/lib/http";
import { findAccessibleDocument, logDocumentAction } from "@/lib/documents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CUSTOMER_DELETABLE = ["PENDING_UPLOAD", "RECEIVED"];

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const doc = await findAccessibleDocument(user, id);
  if (!doc || doc.status === "DELETED") return jsonError(404, "Document not found.");
  if (!isStaff(user) && !CUSTOMER_DELETABLE.includes(doc.status)) {
    return jsonError(403, "This document has been reviewed. Please contact the office to remove it.");
  }

  try {
    await deleteObject(doc.storageKey);
  } catch {
    return jsonError(502, "Could not delete the file. Please try again.");
  }
  await db.document.update({ where: { id: doc.id }, data: { status: "DELETED", deletedAt: new Date() } });
  await logDocumentAction(doc.id, user.id, "DELETED", await clientIp());
  await logInput(user, "documents", "document.deleted", `Deleted the document "${doc.fileName}"`, { type: "customer", id: doc.customerId });
  return jsonResponse({ status: "DELETED" });
}
