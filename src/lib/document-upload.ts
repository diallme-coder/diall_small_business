import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DocumentCategory, type Document } from "@prisma/client";
import { db } from "./db";
import { clientIp } from "./rate-limit";
import { deleteObject, headObject, presignUpload, readObjectPrefix } from "./file-storage";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, isAllowedUploadType, matchesMagicBytes } from "./upload-rules";
import { sanitizeFileName } from "./file-names";
import { logDocumentAction, type DocumentActor } from "./documents";
import { isPlausibleTaxYear } from "@/components/documents/tax-years";

export const MAX_PENDING_PER_CUSTOMER = 40;
const PENDING_WINDOW_MS = 60 * 60 * 1000;

/** The fields both upload forms send; the customer (or guest link) is added by the caller. */
export const documentUploadFields = z.object({
  fileName: z.string().max(200).transform(sanitizeFileName).refine((n) => n.length > 0, "File name is required."),
  contentType: z.string().refine(isAllowedUploadType, "Only PDF, JPG and PNG files are accepted."),
  sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  category: z.nativeEnum(DocumentCategory),
  taxYear: z.number().refine(isPlausibleTaxYear, "Enter a valid tax year.").optional(),
});

type UploadFields = z.infer<typeof documentUploadFields>;

export type PreparedUpload =
  | { ok: true; documentId: string; uploadUrl: string }
  | { ok: false; status: number; error: string };

/**
 * Creates the pending Document row, signs a five-minute PUT URL for it, and records who issued it.
 * The customer must still be active; the guest-link caller has already checked its own token.
 */
export async function prepareDocumentUpload({
  customerId,
  actor,
  ...fields
}: UploadFields & { customerId: string; actor: DocumentActor }): Promise<PreparedUpload> {
  const customer = await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
  if (!customer) return { ok: false, status: 404, error: "Customer not found." };

  const pending = await db.document.count({
    where: {
      customerId: customer.id,
      status: "PENDING_UPLOAD",
      createdAt: { gt: new Date(Date.now() - PENDING_WINDOW_MS) },
    },
  });
  if (pending >= MAX_PENDING_PER_CUSTOMER) {
    return { ok: false, status: 429, error: "Too many unfinished uploads. Please try again later." };
  }

  // Extension comes from the validated type, never from the user's file name.
  const storageKey = `customers/${customer.id}/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[fields.contentType]}`;
  const uploader =
    typeof actor === "string"
      ? { uploadedByUserId: actor, guestLinkId: null }
      : { uploadedByUserId: actor.userId ?? null, guestLinkId: actor.guestLinkId ?? null };
  const document = await db.document.create({
    data: {
      customerId: customer.id,
      ...uploader,
      category: fields.category,
      taxYear: fields.taxYear ?? null,
      fileName: fields.fileName,
      contentType: fields.contentType,
      sizeBytes: fields.sizeBytes,
      storageKey,
    },
    select: { id: true },
  });

  const uploadUrl = await presignUpload(storageKey, fields.contentType, fields.sizeBytes);
  await logDocumentAction(document.id, actor, "UPLOAD_URL_ISSUED", await clientIp());
  return { ok: true, documentId: document.id, uploadUrl };
}

export type ConfirmOutcome =
  | { ok: true; confirmed: boolean }
  | { ok: false; status: number; error: string };

/** Discards the stored object and marks the document REJECTED, with an audit row. */
async function rejectUpload(doc: Document, actor: DocumentActor, reviewNote: string): Promise<ConfirmOutcome> {
  await deleteObject(doc.storageKey).catch(() => undefined);
  await db.document.update({ where: { id: doc.id }, data: { status: "REJECTED", reviewNote } });
  await logDocumentAction(doc.id, actor, "STATUS_CHANGED", await clientIp());
  return { ok: false, status: 422, error: "The uploaded file did not match what was declared and was discarded." };
}

/**
 * Checks the object in storage against the pending row, then marks it RECEIVED. The actor is either a
 * signed-in user or the guest link; every outcome is recorded against that identity.
 */
export async function confirmDocumentUpload(doc: Document, actor: DocumentActor): Promise<ConfirmOutcome> {
  if (doc.status === "RECEIVED") return { ok: true, confirmed: false };
  if (doc.status !== "PENDING_UPLOAD") return { ok: false, status: 409, error: "This upload can no longer be confirmed." };

  const object = await headObject(doc.storageKey);
  if (!object) return { ok: false, status: 409, error: "The file has not finished uploading." };

  if (object.sizeBytes !== doc.sizeBytes || object.contentType !== doc.contentType) {
    // The presigned URL pins type and size, so a mismatch means tampering or a bug.
    return rejectUpload(doc, actor, "Upload did not match the declared file type or size.");
  }

  // The declared type is client-controlled, so check the file's own signature too.
  const prefix = await readObjectPrefix(doc.storageKey);
  if (!prefix) return { ok: false, status: 502, error: "Could not check the uploaded file. Please try again." };
  if (!isAllowedUploadType(doc.contentType) || !matchesMagicBytes(doc.contentType, prefix)) {
    return rejectUpload(doc, actor, "The file's contents did not match its declared file type.");
  }

  // Residual risk accepted: the presigned PUT stays valid for up to 5 minutes after this confirm, so the
  // object could be overwritten with other content. Staff review happens after the upload.
  // updateMany with a status guard makes concurrent confirms safe.
  const updated = await db.document.updateMany({
    where: { id: doc.id, status: "PENDING_UPLOAD" },
    data: { status: "RECEIVED", uploadedAt: new Date() },
  });
  if (updated.count === 1) {
    await logDocumentAction(doc.id, actor, "UPLOAD_CONFIRMED", await clientIp());
  }
  return { ok: true, confirmed: updated.count === 1 };
}
