import { z } from "zod";
import { apiUser, isStaff } from "@/lib/auth";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { documentUploadFields, prepareDocumentUpload } from "@/lib/document-upload";
import { jsonError, jsonResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = documentUploadFields.extend({
  customerId: z.string().min(1).max(40).optional(),
});

export async function POST(request: Request) {
  const auth = await apiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;
  if (await recordHitAndCheckLimit(`doc-upload:${user.id}`, 30, 10 * 60 * 1000)) {
    return jsonError(429, "Too many uploads. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const { customerId, ...fields } = parsed.data;

  const targetCustomerId = customerId ?? user.customerId;
  if (!targetCustomerId) return jsonError(400, "No customer selected.");
  if (targetCustomerId !== user.customerId && !isStaff(user)) return jsonError(403, "Not allowed.");

  const prepared = await prepareDocumentUpload({ customerId: targetCustomerId, actor: user.id, ...fields });
  if (!prepared.ok) return jsonError(prepared.status, prepared.error);
  return jsonResponse({ documentId: prepared.documentId, uploadUrl: prepared.uploadUrl });
}
