import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { WORKPLACE_OFF, workplaceOn } from "@/lib/workplace";
import { openObject } from "@/lib/file-storage";
import { contentDispositionName } from "@/lib/file-names";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff: the blank template PDF, shown in the browser for reference. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getStaffForApi())) return jsonError(403, "Staff only.");
  if (!(await workplaceOn())) return jsonError(403, WORKPLACE_OFF);
  const { id } = await params;
  const template = await db.formTemplate.findUnique({ where: { id }, select: { storageKey: true, name: true, status: true } });
  if (!template || template.status !== "READY") return jsonError(404, "Template not found.");
  const stream = await openObject(template.storageKey);
  if (!stream) return jsonError(404, "Template not found.");
  return new Response(stream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${contentDispositionName(`${template.name} (blank).pdf`)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
