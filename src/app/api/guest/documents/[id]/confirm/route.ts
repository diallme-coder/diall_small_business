import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { confirmDocumentUpload } from "@/lib/document-upload";
import { resolveGuestLink } from "@/lib/guest-links";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ token: z.string().min(1).max(100) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (await recordHitAndCheckLimit("guest-doc-confirm", 60, 10 * 60 * 1000)) {
    return jsonError(429, "Too many uploads. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, "Invalid request.");

  const link = await resolveGuestLink(parsed.data.token);
  if (!link) return jsonError(404, "This link is invalid or has expired.");

  // The document must belong to this customer and have been created by this same link.
  const doc = await db.document.findFirst({
    where: { id, customerId: link.customerId, guestLinkId: link.id },
  });
  if (!doc) return jsonError(404, "Document not found.");

  const outcome = await confirmDocumentUpload(doc, { guestLinkId: link.id });
  if (!outcome.ok) return jsonError(outcome.status, outcome.error);
  if (outcome.confirmed) {
    await logActivity({
      actor: { guestEmail: link.customer.email },
      kind: "input",
      area: "documents",
      action: "document.uploaded_guest",
      summary: `Uploaded the document "${doc.fileName}" through a secure link`,
      target: { type: "customer", id: doc.customerId },
    });
  }
  return jsonResponse({ status: "RECEIVED" });
}
