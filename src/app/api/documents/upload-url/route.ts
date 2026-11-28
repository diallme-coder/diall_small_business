import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DocumentCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { clientIp, recordHitAndCheckLimit } from "@/lib/rate-limit";
import { presignUpload } from "@/lib/file-storage";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, isAllowedUploadType } from "@/lib/upload-rules";
import { sanitizeFileName } from "@/lib/file-names";
import { jsonError, jsonResponse } from "@/lib/http";
import { logDocumentAction } from "@/lib/documents";
import { isPlausibleTaxYear } from "@/components/documents/tax-years";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PENDING_PER_CUSTOMER = 40;
const PENDING_WINDOW_MS = 60 * 60 * 1000;

const bodySchema = z.object({
  fileName: z.string().max(200).transform(sanitizeFileName).refine((n) => n.length > 0, "File name is required."),
  contentType: z.string().refine(isAllowedUploadType, "Only PDF, JPG and PNG files are accepted."),
  sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  category: z.nativeEnum(DocumentCategory),
  taxYear: z.number().refine(isPlausibleTaxYear, "Enter a valid tax year.").optional(),
  customerId: z.string().min(1).max(40).optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  if (await recordHitAndCheckLimit(`doc-upload:${user.id}`, 30, 10 * 60 * 1000)) {
    return jsonError(429, "Too many uploads. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const body = parsed.data;

  const targetCustomerId = body.customerId ?? user.customerId;
  if (!targetCustomerId) return jsonError(400, "No customer selected.");
  if (targetCustomerId !== user.customerId && !isStaff(user)) return jsonError(403, "Not allowed.");

  const customer = await db.customer.findFirst({ where: { id: targetCustomerId, deletedAt: null }, select: { id: true } });
  if (!customer) return jsonError(404, "Customer not found.");

  const pending = await db.document.count({
    where: {
      customerId: customer.id,
      status: "PENDING_UPLOAD",
      createdAt: { gt: new Date(Date.now() - PENDING_WINDOW_MS) },
    },
  });
  if (pending >= MAX_PENDING_PER_CUSTOMER) return jsonError(429, "Too many unfinished uploads. Please try again later.");

  // Extension comes from the validated type, never from the user's file name.
  const storageKey = `customers/${customer.id}/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[body.contentType]}`;
  const document = await db.document.create({
    data: {
      customerId: customer.id,
      uploadedByUserId: user.id,
      category: body.category,
      taxYear: body.taxYear ?? null,
      fileName: body.fileName,
      contentType: body.contentType,
      sizeBytes: body.sizeBytes,
      storageKey,
    },
    select: { id: true },
  });

  const uploadUrl = await presignUpload(storageKey, body.contentType, body.sizeBytes);
  await logDocumentAction(document.id, user.id, "UPLOAD_URL_ISSUED", await clientIp());
  return jsonResponse({ documentId: document.id, uploadUrl });
}
