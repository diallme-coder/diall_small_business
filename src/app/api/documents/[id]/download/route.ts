import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { clientIp } from "@/lib/rate-limit";
import { presignDownload } from "@/lib/r2";
import { jsonError } from "@/lib/http";
import { findAccessibleDocument, logDocumentAction } from "@/lib/documents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const doc = await findAccessibleDocument(user, id);
  if (!doc || (doc.status !== "RECEIVED" && doc.status !== "REVIEWED")) return jsonError(404, "Document not found.");

  // Log before issuing the URL so every issued link has an audit row.
  await logDocumentAction(doc.id, user.id, "DOWNLOAD_URL_ISSUED", await clientIp());
  const url = await presignDownload(doc.storageKey, doc.fileName);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
