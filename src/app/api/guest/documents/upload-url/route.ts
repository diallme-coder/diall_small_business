import { z } from "zod";
import { documentUploadFields, prepareDocumentUpload } from "@/lib/document-upload";
import { resolveGuestLink } from "@/lib/guest-links";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = documentUploadFields.extend({
  token: z.string().min(1).max(100),
});

export async function POST(request: Request) {
  if (await recordHitAndCheckLimit("guest-doc-upload", 30, 10 * 60 * 1000)) {
    return jsonError(429, "Too many uploads. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const { token, ...fields } = parsed.data;

  const link = await resolveGuestLink(token);
  if (!link) return jsonError(404, "This link is invalid or has expired.");

  const prepared = await prepareDocumentUpload({
    customerId: link.customerId,
    actor: { guestLinkId: link.id },
    ...fields,
  });
  if (!prepared.ok) return jsonError(prepared.status, prepared.error);
  return jsonResponse({ documentId: prepared.documentId, uploadUrl: prepared.uploadUrl });
}
