import type { Document } from "@prisma/client";
import { logInput, logOutput } from "@/lib/activity";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { clientIp } from "@/lib/rate-limit";
import { deleteObject, headObject, readObjectPrefix } from "@/lib/file-storage";
import { isAllowedUploadType, matchesMagicBytes } from "@/lib/upload-rules";
import { jsonError, jsonResponse } from "@/lib/http";
import { findAccessibleDocument, logDocumentAction } from "@/lib/documents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Discards the stored object and marks the document REJECTED, with an audit row. */
async function rejectUpload(doc: Document, actorUserId: string, reviewNote: string) {
  await deleteObject(doc.storageKey).catch(() => undefined);
  await db.document.update({ where: { id: doc.id }, data: { status: "REJECTED", reviewNote } });
  await logDocumentAction(doc.id, actorUserId, "STATUS_CHANGED", await clientIp());
  return jsonError(422, "The uploaded file did not match what was declared and was discarded.");
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const doc = await findAccessibleDocument(user, id);
  if (!doc) return jsonError(404, "Document not found.");
  if (doc.status === "RECEIVED") return jsonResponse({ status: doc.status });
  if (doc.status !== "PENDING_UPLOAD") return jsonError(409, "This upload can no longer be confirmed.");

  const object = await headObject(doc.storageKey);
  if (!object) return jsonError(409, "The file has not finished uploading.");

  if (object.sizeBytes !== doc.sizeBytes || object.contentType !== doc.contentType) {
    // The presigned URL pins type and size, so a mismatch means tampering or a bug.
    return rejectUpload(doc, user.id, "Upload did not match the declared file type or size.");
  }

  // The declared type is client-controlled, so check the file's own signature too.
  const prefix = await readObjectPrefix(doc.storageKey);
  if (!prefix) return jsonError(502, "Could not check the uploaded file. Please try again.");
  if (!isAllowedUploadType(doc.contentType) || !matchesMagicBytes(doc.contentType, prefix)) {
    return rejectUpload(doc, user.id, "The file's contents did not match its declared file type.");
  }

  // Residual risk accepted: the presigned PUT stays valid for up to 5 minutes after this confirm, so the
  // object could be overwritten with other content. Staff review happens after the upload.
  // updateMany with a status guard makes concurrent confirms safe.
  const updated = await db.document.updateMany({
    where: { id: doc.id, status: "PENDING_UPLOAD" },
    data: { status: "RECEIVED", uploadedAt: new Date() },
  });
  if (updated.count === 1) {
    await logDocumentAction(doc.id, user.id, "UPLOAD_CONFIRMED", await clientIp());
    await logInput(user, "documents", "document.uploaded", `Uploaded the document "${doc.fileName}"`, { type: "customer", id: doc.customerId });
  }
  return jsonResponse({ status: "RECEIVED" });
}
